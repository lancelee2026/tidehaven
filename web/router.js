const $ = id => document.getElementById(id)
const names = {home:'北岬守望屋', dive:'近岸浅礁'}
const actions = {home:'出海潜水 ↗', dive:'↶ 回小屋'}
let current = null, target = 'home', safe = null, homeView = null
let ticket = 0, poll = 0, teardown = Promise.resolve()
function detach() {
  const frame = current
  if (!frame) return teardown
  current = null
  const api = frame.contentWindow.tidehavenScene
  if (api?.ready() && frame.dataset.scene === 'home') homeView = api.snapshot()
  teardown = (async () => {
    try { await api?.dispose() } finally { frame.remove() }
  })()
  return teardown
}
function waiting(scene) {
  document.body.dataset.scene = scene
  document.body.dataset.phase = 'loading'
  $('curtain').hidden = false
  $('travel').hidden = $('retry').hidden = true
  $('return').hidden = !safe || safe === scene
  $('place').textContent = names[scene]
  $('status').textContent = scene === 'home' ? '正在打开小屋' : '正在进入浅礁'
}
function failed(message) {
  clearInterval(poll)
  document.body.dataset.phase = 'error'
  $('curtain').hidden = false
  $('status').textContent = message
  $('travel').hidden = true
  $('retry').hidden = false
  $('return').hidden = !safe
  if (safe === target) $('return').hidden = true
  // A context loss in a live scene may still leave the other scene usable.
  if (safe === target && safe) {
    $('return').hidden = false
    $('return').textContent = target === 'home' ? '去浅礁' : '返回小屋'
  }
}
async function enter(scene) {
  const id = ++ticket
  clearInterval(poll)
  target = scene
  $('return').textContent = '返回上一处'
  waiting(scene)
  await detach()
  if (ticket !== id) return
  const frame = document.createElement('iframe')
  frame.title = names[scene]
  frame.dataset.scene = scene
  const url = new URL('./'+scene+'/index.html', location.href)
  if (scene === 'home' && homeView) url.searchParams.set('weather', homeView.weather)
  frame.src = url.href
  current = frame
  $('world').append(frame)
  const started = performance.now()
  poll = setInterval(() => {
    if (ticket !== id) return
    const api = frame.contentWindow.tidehavenScene
    if (api?.failure()) return failed(api.failure())
    if (api?.ready()) {
      clearInterval(poll)
      if (scene === 'home') api.restore(homeView)
      safe = scene
      document.body.dataset.phase = 'ready'
      $('curtain').hidden = true
      $('travel').textContent = actions[scene]
      $('travel').hidden = false
      frame.contentWindow.focus()
      return
    }
    if (api?.status()) $('status').textContent = api.status()
    if (performance.now() - started > 90000) failed('载入超时。请检查本地服务，并确认浏览器支持 WebGL。')
  }, 85)
}
window.addEventListener('message', event => {
  if (event.origin !== location.origin || !current || event.source !== current.contentWindow) return
  if (event.data?.type === 'scene-error') failed(event.data.detail)
  if (event.data?.type === 'scene-ui' && document.body.dataset.phase === 'ready') $('travel').hidden = !event.data.detail
})
$('travel').onclick = () => enter(target === 'home' ? 'dive' : 'home')
$('retry').onclick = () => enter(target)
$('return').onclick = () => enter(safe === target ? (target === 'home' ? 'dive' : 'home') : safe)
enter('home')
