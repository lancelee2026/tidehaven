// Runs inside the scene document. Each document owns its original engine and assets.
(() => {
  if (parent === window) return
  const home = /\/home\//.test(location.pathname)
  let stopped = false
  const send = (type, detail) => {
    if (!stopped) parent.postMessage({ type, detail }, location.origin)
  }
  const ready = () => home ? !!window.cabin?.ready : document.body?.dataset.ready === 'true'
  const status = () => document.querySelector('#status')?.textContent || ''
  window.tidehavenScene = {
    ready, status,
    failure() {
      if (document.body?.classList.contains('error') || document.body?.dataset.failure) return status()
      return ''
    },
    snapshot() {
      if (!home || !ready()) return null
      const [x,y,z] = cabin.position
      const [pitch,yaw] = cabin.rotation
      // The cabin uses YXZ Euler angles and looks towards local -Z.
      return { pos:[x,y,z], aim:[x-Math.sin(yaw)*Math.cos(pitch), y+Math.sin(pitch), z-Math.cos(yaw)*Math.cos(pitch)],
        weather:document.querySelector('#fair').getAttribute('aria-pressed') === 'true' ? 'day' : 'night' }
    },
    restore(state) {
      if (home && state) cabin.view(state.pos, state.aim)
    },
    async dispose() {
      stopped = true
      if (!ready()) return
      if (!home) {
        // Let the original queued localStorage checkpoint finish before detaching its window.
        window.dispatchEvent(new PageTransitionEvent('pagehide'))
        await new Promise(resolve => setTimeout(resolve, 0))
      }
      const canvas = document.querySelector('canvas')
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl')
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }
  addEventListener('webglcontextlost', () => send('scene-error', '图形上下文中断。可以重试，或返回上一处。'), true)
  addEventListener('error', e => {
    if (e.target instanceof HTMLScriptElement || e.target instanceof HTMLLinkElement)
      send('scene-error', '场景文件读取失败。请检查本地服务后重试。')
  }, true)
  if (home) {
    addEventListener('DOMContentLoaded', () => {
      new MutationObserver(() => send('scene-ui', !document.body.classList.contains('clear')))
        .observe(document.body, { attributes:true, attributeFilter:['class'] })
    })
  }
})()
