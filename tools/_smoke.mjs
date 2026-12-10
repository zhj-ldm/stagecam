// 临时冒烟脚本：连 CDP → 打开设置面板 → 截图。用完即删。
const base = 'http://127.0.0.1:9222'
const list = await (await fetch(`${base}/json/list`)).json()
const page = list.find((t) => t.type === 'page')
if (!page) throw new Error('no page')
const ws = new WebSocket(page.webSocketDebuggerUrl)
let id = 0
const waiting = new Map()
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data)
  if (msg.id && waiting.has(msg.id)) {
    waiting.get(msg.id)(msg)
    waiting.delete(msg.id)
  }
}
await new Promise((r) => (ws.onopen = r))
const send = (method, params = {}) =>
  new Promise((resolve) => {
    const mid = ++id
    waiting.set(mid, resolve)
    ws.send(JSON.stringify({ id: mid, method, params }))
  })
const evalJs = async (expr) => {
  const res = await send('Runtime.evaluate', {
    expression: expr,
    awaitPromise: true,
    returnByValue: true
  })
  return res.result?.result?.value
}
await send('Runtime.enable')

// 侧边栏把手 → 设置按钮
const step1 = await evalJs(`(() => {
  const btns = [...document.querySelectorAll('button')]
  const handle = btns.find(b => (b.getAttribute('aria-label')||'').includes('相册'))
  if (!handle) return 'no-handle'
  handle.click()
  return 'handle'
})()`)
await new Promise((r) => setTimeout(r, 500))
const step2 = await evalJs(`(() => {
  const btns = [...document.querySelectorAll('button')]
  const gear = btns.find(b => (b.getAttribute('aria-label')||'') === '设置')
  if (!gear) return 'no-gear:' + btns.map(b=>b.getAttribute('aria-label')).filter(Boolean).join(',')
  gear.click()
  return 'gear'
})()`)
await new Promise((r) => setTimeout(r, 700))
const hasPanel = await evalJs(`document.body.innerText.includes('触摸与性能')`)
const shot = await send('Page.captureScreenshot', { format: 'png' })
if (shot.result?.data) {
  const fs = await import('node:fs/promises')
  await fs.writeFile('tools/_shot.png', Buffer.from(shot.result.data, 'base64'))
}
console.log(JSON.stringify({ step1, step2, hasPanel }))
ws.close()
