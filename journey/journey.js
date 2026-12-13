const byId = id => document.getElementById(id)
const base = new URL('./', location.href)
const tabs = Array.from(document.querySelectorAll('[role=tab]'))
const guides = tabs.map(tab => tab.getAttribute('aria-controls'))
const frames = Object.fromEntries(guides.map(id => [id, byId(id).querySelector('iframe')]))
const [key, section] = location.hash.slice(1).split('~')
const shareURL = base.href + '#' + key
const state = { shell: 'pending', handbook: 'pending', camera: 'pending' }
const sheet = document.querySelector('dialog')

function updateStatus(id, value) {
  state[id] = value
  if (id !== 'shell') byId(id + '-status').textContent = value === 'saved' ? '已保存' : '尚未离线保存'
  const values = Object.values(state)
  const saved = values.every(status => status === 'saved')
  byId('more').classList.toggle('saved', saved)
  if (saved) {
    byId('offline').textContent = '已可离线打开'
    byId('tip').textContent = '请收藏完整链接。断网后，用当前浏览器打开书签即可查看两份资料。'
  } else if (values.includes('failed')) {
    byId('offline').textContent = '离线资料尚未就绪'
    byId('tip').textContent = '请保持联网并重新载入页面，或分别在旅行手册和摄影指南中下载离线版。'
  }
}

async function prepareShell() {
  if (!('serviceWorker' in navigator) || !('caches' in window)) return false
  const service = navigator.serviceWorker
  let reg = await service.getRegistration(base.href)
  if (!reg?.active || reg.scope !== base.href) {
    reg = await service.register('sw.js', { scope: './', updateViaCache: 'none' })
  }
  await service.ready
  if (!reg.active || reg.scope !== base.href) return false
  const channel = new MessageChannel()
  const version = new Promise(resolve => channel.port1.onmessage = event => resolve(event.data))
  reg.active.postMessage('version', [channel.port2])
  const cacheName = 'ce-journey-shell-v1-' + await version
  const files = ['index.html', 'journey.js', 'journey.css']
  const cached = await Promise.all(files.map(file => caches.match(new URL(file, base), { cacheName })))
  return cached.every(Boolean)
}

function choose(id) {
  for (const tab of tabs) {
    const panel = byId(tab.getAttribute('aria-controls'))
    const selected = panel.id === id
    tab.setAttribute('aria-selected', String(selected))
    tab.tabIndex = selected ? 0 : -1
    panel.inert = !selected
    panel.setAttribute('aria-hidden', String(!selected))
  }
  history.replaceState(null, '', shareURL + (id === 'camera' ? '~camera' : ''))
}

function requestLink(message) {
  byId('message').textContent = message
  byId('unlock').hidden = false
  byId('unlock').onsubmit = event => {
    event.preventDefault()
    const match = byId('link').value.trim().match(/#([\w-]{43}(?:~camera)?)$/)
    if (!match) {
      byId('message').textContent = '请复制合并版的完整链接，包括 # 后面的字符。'
      return
    }
    history.replaceState(null, '', base.href + '#' + match[1])
    location.reload()
  }
}

async function share() {
  if (navigator.share) {
    try {
      await navigator.share({ title: '中欧旅拍 · 旅行手册与摄影指南', url: shareURL })
      return
    } catch (error) {
      if (error.name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(shareURL)
    byId('send').textContent = '完整链接已复制'
  } catch {
    const copy = byId('copy')
    copy.value = shareURL
    copy.hidden = false
    copy.select()
  }
}

// Each guide keeps its own document, navigation history and offline storage.
// Reuse its verified readiness result rather than assuming that loading the frame saved it.
function observeGuide(id, frame) {
  let lastProgress = Date.now()
  let previous
  const timer = setInterval(() => {
    const doc = frame.contentDocument
    if (doc && id === 'handbook' && frame.contentWindow.travelShare) {
      clearInterval(timer)
      frame.contentWindow.travelShare.ready.then(saved => updateStatus(id, saved ? 'saved' : 'failed'))
      return
    }
    const progress = doc?.querySelector('progress')
    if (progress && progress.value !== previous) {
      previous = progress.value
      lastProgress = Date.now()
      byId(id + '-status').textContent = '正在准备 ' + progress.value + ' / ' + progress.max
    }
    const photoStatus = doc?.getElementById('offline-state')?.textContent
    if (photoStatus?.includes('已可离线打开')) {
      clearInterval(timer)
      updateStatus(id, 'saved')
    } else if (photoStatus?.includes('下载离线版')) {
      clearInterval(timer)
      updateStatus(id, 'failed')
    } else if (state[id] !== 'failed' && (!doc || doc.querySelector('#retry:not([hidden]), #unlock:not([hidden])') || Date.now() - lastProgress > 150000)) {
      // A guide can retry in place without reloading the combined page.
      updateStatus(id, 'failed')
    }
  }, 500)
}

async function openJourney() {
  if (!/^[\w-]{43}$/.test(key)) return requestLink('请扫描分享二维码，或粘贴中欧旅拍的完整链接。')
  if (!window.isSecureContext || !crypto.subtle || !window.DecompressionStream) {
    byId('message').textContent = '请在新版 Safari 或 Chrome 中打开完整分享链接。'
    return
  }
  const bytes = str => Uint8Array.from(atob(str), c => c.charCodeAt(0))
  const raw = bytes(key.replace(/-/g, '+').replace(/_/g, '/') + '=')
  const wrapped = bytes(document.querySelector('meta[name=guide-data]').content)
  const cipher = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt'])
  const data = await crypto.subtle.decrypt({
    name: 'AES-GCM', iv: wrapped.slice(0, 12), additionalData: new TextEncoder().encode('journey/v1'),
  }, cipher, wrapped.slice(12))
  const tokens = JSON.parse(new TextDecoder().decode(data))
  const initial = section === 'camera' ? 'camera' : 'handbook'
  byId('gate').hidden = true
  byId('journey').hidden = false
  choose(initial)
  Promise.race([prepareShell(), new Promise(resolve => setTimeout(() => resolve(false), 25000))])
    .then(saved => updateStatus('shell', saved ? 'saved' : 'failed'))
    .catch(() => updateStatus('shell', 'failed'))
  for (const tab of tabs) {
    tab.onclick = () => choose(tab.getAttribute('aria-controls'))
    tab.onkeydown = event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
      event.preventDefault()
      const target = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs[1] : tabs.find(other => other !== tab)
      target.focus()
      target.click()
    }
  }
  byId('more').onclick = () => sheet.showModal()
  byId('send').onclick = share
  for (const id of [initial, ...guides.filter(guide => guide !== initial)]) {
    const frame = frames[id]
    frame.fetchPriority = id === initial ? 'high' : 'low'
    frame.src = new URL('../' + id + '/#' + tokens[id], base).href
    observeGuide(id, frame)
  }
}

openJourney().catch(() => requestLink('链接无法打开，请重新扫描中欧旅拍的分享二维码。'))
