import assert from 'node:assert/strict'
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { SaveStore } from '../desktop/storage.ts'
import { act, advance, getPanel, newGame, type GameState } from '../src/sim/game.ts'

const overnight = (state: GameState) => act(state, 'home', 'sleep')
const reload = (state: GameState): GameState => JSON.parse(JSON.stringify(state))

function orderAction(s: GameState, kind: 'pack' | 'pay') {
  const site = s.job!.site
  const action = getPanel(s, site).actions.find(a => a.id.startsWith(kind + ':'))
  assert.ok(action, '当前订单应能' + (kind === 'pack' ? '装袋' : '收款'))
  return action.id
}

test('第七天最后一趟配送在 23 点结薪，正好够次晨房租，读档不重复扣租', () => {
  let s = newGame()
  for (let day = 1; day <= 2; day++) {
    s = overnight(act(act(s, 'wholesale', 'buy20'), 'home', 'meal'))
  }
  for (let day = 3; day < 7; day++) s = overnight(s)
  s = act(advance(s, 840), 'bus', 'delivery')
  s = advance(s, 119.5)
  assert.deepEqual([s.day, s.minute, s.cash], [7, 1379.5, 100])

  const morning = advance(reload(s), 0.5)
  assert.deepEqual([morning.day, morning.minute, morning.cash, morning.debt, morning.rentDay], [8, 420, 0, 0, 15])
  assert.deepEqual(morning.ledger.slice(0, 2).map(e => [e.day, e.minute, e.amount, e.balance]),
    [[8, 420, -140, 0], [7, 1380, 40, 140]])
  assert.equal(morning.job, null)
  assert.equal(morning.deliveries, 0)
  assert.deepEqual(advance(reload(morning), 1).ledger, morning.ledger)
})

test('鲜饮拆卖后只报损剩货，日结不再扣现金，下一晚不生成重复结算', () => {
  let s = act(act(newGame(), 'wholesale', 'buy10'), 'river', 'open')
  s = act(s, 'river', 'wait')
  s = act(s, 'river', orderAction(s, 'pack'))
  s = act(s, 'river', orderAction(s, 'pay'))
  s = act(s, 'river', 'leave')
  // 10 杯进货 44 元，卖出 1 杯，剩余成本四舍五入到 40 元。
  assert.deepEqual([s.stock, s.stockCost, s.cash], [9, 40, 246])
  const morning = overnight(s)
  assert.deepEqual([morning.stock, morning.stockCost, morning.cash], [0, 0, 246])
  assert.deepEqual(morning.trade, { revenue: 0, purchases: 0, fees: 0 })
  assert.deepEqual(morning.ledger, s.ledger)
  const reports = overnight(reload(morning)).phone.filter(m => m.from === '经营日结')
  assert.equal(reports.length, 1)
  assert.match(reports[0].text, /营业额 8 元.*进货 44 元.*报损 40 元.*摊费 18 元.*经营净额 -54 元/)
})

test('已装袋的订单在截止分钟失效，旧收款按钮不能扣新客的货', () => {
  let s = act(newGame(), 'cafe', 'shift')
  s = act(s, 'cafe', orderAction(s, 'pack'))
  s = act(s, 'cafe', orderAction(s, 'pack'))
  const stale = orderAction(s, 'pay')
  const first = s.job!.order!
  s = advance(s, first.expires - s.minute - 0.25)
  assert.equal(s.job!.order?.id, first.id)
  s = advance(reload(s), 0.25)
  assert.equal(s.job!.order, null)
  assert.equal(s.job!.impatient, 1)
  let next = act(s, 'cafe', 'wait')
  const second = next.job?.order
  assert.ok(second)
  assert.notEqual(second.id, first.id)
  assert.equal(second.qty, first.qty)
  for (let i = 0; i < second.qty; i++) next = act(next, 'cafe', orderAction(next, 'pack'))
  assert.notEqual(orderAction(next, 'pay'), stale)
  const retry = act(next, 'cafe', stale)
  assert.deepEqual(retry.job, next.job)
  assert.deepEqual([retry.cafe.stock, retry.cafe.revenue, retry.cash], [10, 0, 300])
})

test('赊货到期当天仍能守约，逾期只扣一次信任，结清时清除到期日', () => {
  let s = act(act(newGame(), 'cafe', 'shift'), 'cafe', 'finish')
  s = act(advance(s, 810 - s.minute), 'wholesale', 'credit')
  const trust = s.friends.林姐.trust
  const due = overnight(s)
  assert.deepEqual([due.day, due.due, due.credit, due.friends.林姐.trust], [2, 2, 44, trust])
  const onTime = act(due, 'wholesale', 'repay')
  assert.equal(overnight(onTime).friends.林姐.trust, onTime.friends.林姐.trust)
  const overdue = overnight(reload(due))
  assert.ok(overdue.friends.林姐.trust < trust, '首次逾期应影响信用')
  assert.ok(overdue.book.some(entry => entry.title === '商业信用' && entry.text.includes('逾期')))
  const later = overnight(reload(overdue))
  assert.equal(later.friends.林姐.trust, overdue.friends.林姐.trust)
  assert.equal(later.credit, 44)
  const paid = act(later, 'wholesale', 'repay')
  assert.deepEqual([paid.credit, paid.due, paid.cash], [0, 0, later.cash - 44])
})

async function fixture(t: TestContext) {
  const path = await mkdtemp(join('tests', '.hewan-'))
  t.after(() => rm(path, { recursive: true, force: true }))
  return { path, store: new SaveStore(path) }
}

test('存档请求按提交顺序执行，错误写入不阻塞队列，退出前能等待最后一次落盘', async t => {
  const { path, store } = await fixture(t)
  const first = JSON.stringify(newGame())
  const second = JSON.stringify(overnight(newGame()))
  const writes = Promise.all([
    store.save(first),
    store.load(),
    assert.rejects(store.save('{"day":'), SyntaxError),
    store.load(),
    store.save(second),
  ])
  assert.equal(store.busy, true)
  await store.flush()
  assert.equal(store.busy, false)
  const [, before, , after] = await writes
  assert.equal(before, first)
  assert.equal(after, first)
  assert.equal(await new SaveStore(path).load(), second)
  assert.deepEqual((await readdir(path)).sort(), ['save.backup.json', 'save.json'])
})

test('重复自动保存仍保留上一版，主档截断后能恢复，修复时不将坏档写入备份', async t => {
  const { path, store } = await fixture(t)
  const first = JSON.stringify(newGame())
  const second = JSON.stringify(overnight(newGame()))
  assert.equal(await store.load(), null)
  await store.save(first)
  await store.save(second)
  await store.save(second)
  const corrupt = () => writeFile(join(path, 'save.json'), '{"day":')
  await corrupt()
  const restarted = new SaveStore(path)
  assert.equal(await restarted.load(), first)
  await restarted.save(second)
  assert.equal(await restarted.load(), second)
  await corrupt()
  assert.equal(await restarted.load(), first)
})
