// Injected as the body of an async function by desktop/smoke.ts.
// npm run build && bash scripts/smoke.sh smoke-play scripts/smoke-play.js
// The smoke harness uses its own profile under work/. It must never use a live save.
const check = (value, reason) => { if (!value) throw new Error(reason) }
const find = selector => document.querySelector(selector)
const text = selector => find(selector)?.textContent ?? ''
const key = (code, down) => window.dispatchEvent(
  new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true }))
const tap = code => { key(code, true); key(code, false) }
const until = async (predicate, reason, limit = 6000) => {
  const deadline = performance.now() + limit
  while (!predicate()) {
    check(performance.now() < deadline, reason)
    await wait(40)
  }
}
const click = command => {
  const button = find('#layer button[data-cmd="' + command + '"]')
  check(button && !button.disabled, 'Missing action ' + command)
  button.click()
}
const readDisk = async (ready = () => true) => {
  const deadline = performance.now() + 6000
  while (performance.now() < deadline) {
    // Renderer writes can still be waiting for the previous IPC acknowledgement.
    await wait(30)
    const data = JSON.parse(await window.hewan.load())
    if (ready(data)) return data
  }
  throw new Error('Timed out waiting for the expected disk state')
}
const save = async () => {
  let saved = false
  const observer = new MutationObserver(() => { saved = text('#toast').includes('已保存') })
  observer.observe(find('#toast'), { childList: true })
  try {
    tap('F5')
    await until(() => saved, 'Save failed')
  } finally {
    observer.disconnect()
  }
  const data = await readDisk()
  check(data?.manual && data?.auto, 'Missing saved state')
  return data.manual
}
const restore = () => {
  tap('Escape')
  click('restore')
  click('apply:restore')
}

check(window.__hewanShot && window.hewan && window.__hewanReady, 'Expected local smoke harness')
const canvas = find('#world')
check(canvas?.width > 0 && canvas.height > 0, 'No render surface')
const resolution = [canvas.width, canvas.height]
if (await readDisk()) {
  tap('Escape')
  click('restart')
  click('apply:restart')
}
const initial = await save()
check(initial.game.cash === 300 && initial.game.day === 1, 'Invalid start')

const frameTimes = []
const started = performance.now()
let last = started
key('KeyW', true)
while (last - started < 750) {
  const now = await new Promise(resolve => requestAnimationFrame(resolve))
  if (now > last) frameTimes.push(now - last)
  last = now
}
key('KeyW', false)
canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -100 }))
tap('Escape')
const moved = await save()
const distance = Math.hypot(moved.player.x - initial.player.x, moved.player.z - initial.player.z)
check(distance > .1, 'Forward movement failed')
check(moved.player.zoom < initial.player.zoom, 'Zoom did not change')
await wait(450)
check((await save()).game.minute === moved.game.minute, 'Clock advanced while paused')
await shot('paused')
click('close')
tap('KeyT')
tap('KeyT')
check(text('#speed') === '12×', 'Fast-forward unavailable')
const before = text('#clock')
await until(() => text('#clock') !== before, 'Clock did not resume')
restore()
tap('Escape')
const resumed = (await readDisk(data => data?.auto.game.minute === moved.game.minute)).auto
check(resumed.game.minute === moved.game.minute && resumed.player.zoom === moved.player.zoom &&
  resumed.player.x === moved.player.x && resumed.player.z === moved.player.z, 'Save did not restore')
click('close')

tap('KeyM')
click('go:cafe')
await until(() => find('[data-cmd="act:shift"]'), 'Could not reach breakfast shop', 30000)
click('act:shift')
tap('Digit1')
tap('Escape')
const half = await save()
const order = half.game.job?.order
check(order?.qty === 2 && order.packed === 1, 'Missing partially packed order')
click('close')
await wait(100)
await shot('half-packed')
tap('Digit1')
await readDisk(data => data?.auto.game.job?.order?.packed === 2)
restore()
const restored = (await readDisk(data => data?.auto.game.job?.order?.packed === 1)).auto.game.job.order
check(restored.id === order.id && restored.packed === 1, 'Partial order was lost')
tap('Digit1')
tap('Digit1')
const paid = (await readDisk(data => data?.auto.game.cafe.revenue === 16)).auto.game
check(paid.cafe.stock === 8 && paid.cafe.revenue === 16 && paid.cash === 300, 'Incorrect receipt')
click('act:finish')
const final = (await readDisk(data => !data?.auto.game.job)).auto.game
check(!final.job && final.cash === 340 && final.wages === 40, 'Incorrect wages')
tap('KeyP')
click('tab:1')
await wait(200)
await shot('ledger')
frameTimes.sort((a, b) => a - b)
return {
  resolution, distance, zoom: resumed.player.zoom, frames: frameTimes.length,
  medianFrameMs: frameTimes[Math.floor(frameTimes.length / 2)],
  p95FrameMs: frameTimes[Math.floor(frameTimes.length * .95)],
  shopReceipt: paid.cafe.revenue, wages: final.wages, cash: final.cash,
}
