// 世界只按游戏分钟推进。UI、未来的远程控制器和存档回放均可提交同一种行动。
export type Site = 'home' | 'cafe' | 'wholesale' | 'station' | 'river' | 'bus'
type Spot = 'station' | 'river'
type Person = '老王' | '林姐' | '阿岚' | '小许'
type Stamp = { day: number; minute: number }
type Friend = { trust: number; memory: string; last: number }
export type Choice = { id: string; label: string; disabled?: string }
export type Panel = { title: string; text: string; actions: Choice[] }
export type Order = { id: number; qty: number; packed: number; price: number; buyer: string; expires: number }
export type Job = {
  kind: 'cafe' | 'delivery' | 'stall'; site: Site; title: string
  start: number; end: number; auto: boolean; order: Order | null
  sold: number; revenue: number; fee: number; initial: number; cost: number
  passed: number; impatient: number; tooDear: number; competing: number
  next: number; offered: boolean; shared: boolean; alternative: boolean
}
type Booking = { site: Spot; owner: '我' | '阿岚'; fee: number }
export type GameState = Stamp & {
  version: 1; sequence: number; cash: number; energy: number; stock: number; stockCost: number
  weather: string; price: number; debt: number; rentDay: number; message: string; goal: string
  job: Job | null; decision: string
  phone: (Stamp & { from: string; text: string })[]
  ledger: (Stamp & { title: string; amount: number; balance: number })[]
  book: (Stamp & { title: string; text: string })[]
  friends: Record<Person, Friend>
  cafe: { stock: number; revenue: number; worked: boolean; booked: number; referred: boolean }
  wholesale: { stock: number; price: number; requested: number; replenishment: number; shortDays: number }
  hold: { qty: number; price: number; until: number } | null
  credit: number; due: number; bookings: Booking[]
  lan: { cash: number; stock: number; sales: number; plan: '配送' | '夜市' | '歇业'; price: number }
  meals: number; deliveries: number; wages: number; sales: number
  trade: { revenue: number; purchases: number; fees: number }
}

const titles: Record<Site, string> = {
  home: '安和里 · 租屋', cafe: '老王早点', wholesale: '林姐批发部',
  station: '站前摊', river: '河湾夜市', bus: '公交站 · 跑腿点'
}
const goals = ['', '留够下期房租', '完成三次短工', '卖出第一杯鲜饮', '认识四位街坊']
const forecast = ['晴', '多云', '晴', '小雨', '阵雨', '晴', '多云']
const rain = (s: GameState) => s.weather.includes('雨')
const stamp = (s: GameState) => ({ day: s.day, minute: Math.floor(s.minute) })
const friend = (): Friend => ({ trust: 0, memory: '', last: 0 })
export function clock(minute: number) {
  return [Math.floor(minute / 60), Math.floor(minute % 60)].map(n => String(n).padStart(2, '0')).join(':')
}
export function newGame(): GameState {
  const s: GameState = {
    version: 1, sequence: 0, day: 1, minute: 420, cash: 300, energy: 100, stock: 0, stockCost: 0,
    weather: '晴', price: 8, debt: 0, rentDay: 8, message: '搬进安和里。老王缺早班帮手，林姐的鲜饮也刚到货。', goal: '',
    job: null, decision: '', phone: [], ledger: [], book: [],
    friends: { 老王: friend(), 林姐: friend(), 阿岚: friend(), 小许: friend() },
    cafe: { stock: 10, revenue: 0, worked: false, booked: 0, referred: false },
    wholesale: { stock: 30, price: 4, requested: 0, replenishment: 10, shortDays: 0 },
    hold: null, credit: 0, due: 0, bookings: [],
    lan: { cash: 110, stock: 0, sales: 0, plan: '配送', price: 8 },
    meals: 0, deliveries: 0, wages: 0, sales: 0, trade: { revenue: 0, purchases: 0, fees: 0 }
  }
  say(s, '房东', '第一周租金已付。第 8 天早上续租 140 元，钱不够可以回家补交。')
  say(s, '街坊群', '老王 11 点前招短班。公交站有配送。站前早上人多，河边傍晚热闹，鲜饮当天卖完才好。')
  return s
}
function say(s: GameState, from: string, text: string) {
  s.phone.unshift({ ...stamp(s), from, text })
  if (s.phone.length > 120) s.phone.pop()
  s.message = text
}
function learn(s: GameState, title: string, text: string) {
  // 每个概念保留最近一次亲历，同一次成交的收据在流水与手机中独立保存。
  s.book = s.book.filter(x => x.title !== title)
  s.book.unshift({ ...stamp(s), title, text })
}
function money(s: GameState, title: string, amount: number) {
  s.cash += amount
  s.ledger.unshift({ ...stamp(s), title, amount, balance: s.cash })
  if (s.ledger.length > 300) s.ledger.pop()
}
function remember(s: GameState, who: Person, memory: string, trust = 1) {
  const f = s.friends[who]
  f.memory = memory
  f.trust = Math.max(-3, Math.min(10, f.trust + trust))
}

export function known(s: GameState) {
  return '鲜饮 ' + s.stock + ' 杯 · 第 ' + s.rentDay + ' 天租金 140 元' +
    (s.debt ? ' · 欠租 ' + s.debt + ' 元' : '') + (s.credit ? ' · 应付货款 ' + s.credit + ' 元' : '')
}
export function tips(s: GameState): string[] {
  const out: string[] = []
  if (s.job) out.push(s.job.title + ' · ' + clock(s.job.end) + ' 结束' + (s.job.auto ? ' · 自动中' : ' · 手动中'))
  if (s.cafe.booked) out.push('第 ' + s.cafe.booked + ' 天 07:00–08:00 到老王早点报到')
  if (s.hold) out.push('林姐留货 ' + s.hold.qty + ' 杯 × ' + s.hold.price + ' 元 · ' + clock(s.hold.until) + ' 前取')
  for (const b of s.bookings) if (b.owner === '我') out.push(titles[b.site] + ' 已付 ' + b.fee + ' 元，18:00–18:30 到摊')
  if (s.stock) out.push('手中鲜饮成本 ' + s.stockCost + ' 元 · 今晚 23:00 报损')
  if (s.credit) out.push('第 ' + s.due + ' 天应付林姐 ' + s.credit + ' 元 · 到店还款')
  if (s.debt) out.push('欠租 ' + s.debt + ' 元 · 回家补交')
  if (s.goal) {
    const progress = ['', Math.max(0, s.cash - s.debt - s.credit) + ' / 140 元', s.wages / 40 + ' / 3 班',
      s.sales + ' 杯', Object.values(s.friends).filter(f => f.memory).length + ' / 4 人']
    out.push(s.goal + ' · ' + progress[goals.indexOf(s.goal)])
  }
  if (!out.length) out.push(s.energy < 20 || s.minute > 1260 ? '回家看看收支，休息一下。' :
    s.minute < 660 && !s.cafe.worked ? '11 点前去老王早点，或到公交站接配送。' :
    (s.deliveries < 2 ? '到公交站接配送，或' : '') + '去林姐批发部看看鲜饮进价。')
  return out
}

function reserveSpot(s: GameState, site: Spot, owner: Booking['owner']) {
  const fee = site === 'river' ? 18 : 30
  if (s.bookings.some(b => b.site === site || b.owner === owner)) return false
  if ((owner === '我' ? s.cash : s.lan.cash) < fee) return false
  if (owner === '我') {
    s.trade.fees += fee
    money(s, titles[site] + ' · 预付摊费', -fee)
  }
  else s.lan.cash -= fee
  s.bookings.push({ site, fee, owner })
  return true
}
function stockOut(s: GameState, qty: number) {
  if (s.wholesale.stock < qty) return false
  s.wholesale.stock -= qty
  return true
}
function takeGoods(s: GameState, qty: number, cost: number, credit = false) {
  if (credit) {
    s.credit = cost
    s.due = s.day + 1
    learn(s, '商业信用', '林姐听过老王引荐，允许赊货 ' + cost + ' 元。付款推迟到明天，商品成本仍要计入经营账。')
  } else money(s, '林姐 · 鲜饮 ' + qty + ' 杯', -cost)
  s.stock += qty
  s.stockCost += cost
  s.trade.purchases += cost
  remember(s, '林姐', credit ? '老王介绍，第一次给你挂账。' : '上次来取走了 ' + qty + ' 杯，钱货两清。')
  learn(s, '预算约束', '这批货成本 ' + cost + ' 元。现在现金 ' + s.cash + ' 元，扣除应付货款、欠租和下期租金后余 ' +
    (s.cash - s.credit - s.debt - 140) + ' 元。还得留日常开销，进货多会占用周转的钱。')
  say(s, '林姐 · 提货', qty + ' 杯共 ' + cost + ' 元' + (credit ? '，明天到店还款。' : '，已付款。') + '今晚剩货报损。')
}

function packOrPay(s: GameState, j: Job, o: Order) {
  if (o.packed < o.qty) {
    o.packed++
    s.message = o.buyer + ' · 已装袋 ' + o.packed + ' / ' + o.qty + ' 杯'
    return
  }
  const total = o.qty * o.price
  const label = o.buyer + ' · ' + o.qty + ' 杯 × ' + o.price + ' 元'
  if (j.kind === 'cafe') {
    s.cafe.stock -= o.qty
    s.cafe.revenue += total
    learn(s, '工资与营业额', '你替老王收了 ' + total + ' 元，货是店里的。店铺营业额还要覆盖进货、工资和房租。你按约定领班次工资。')
  } else {
    // 同一批拆卖时采用累计成本分摊，避免逐杯四舍五入造成尾差。
    s.stock -= o.qty
    s.stockCost = Math.round(j.cost * s.stock / j.initial)
    s.sales += o.qty
    s.trade.revenue += total
    money(s, label + ' #' + o.id, total)
  }
  j.sold += o.qty
  j.revenue += total
  j.order = null
  say(s, j.kind === 'cafe' ? '店铺代收' : '摊位成交', '#' + o.id + ' ' + label + '，' +
    (j.kind === 'cafe' ? '店铺' : '个人') + '入账 ' + total + ' 元。')
}
function offer(s: GameState, j: Job, qty: number, price: number, buyer: string, expires: number) {
  j.order = { id: ++s.sequence, qty, price, buyer, packed: 0, expires }
  if (!j.auto) s.message = buyer + ' 想买 ' + qty + ' 杯，等到 ' + clock(expires) + '。'
}

function begin(s: GameState, kind: Job['kind'], site: Site, fee = 0, shared = false) {
  const start = Math.floor(s.minute)
  const title = kind === 'cafe' ? '老王 · 柜台短班' : kind === 'delivery' ? '街区配送' : titles[site] + ' · 卖鲜饮'
  const j: Job = {
    kind, site, title, start, end: start + 120, auto: kind === 'delivery', order: null, sold: 0,
    revenue: 0, fee, initial: s.stock, cost: s.stockCost, passed: 0, impatient: 0, tooDear: 0,
    competing: 0, next: start + 1, offered: false, shared, alternative: s.deliveries < 2 && s.energy >= 20
  }
  s.job = j
  s.energy -= 20
  if (kind === 'cafe') {
    s.cafe.booked = 0
    s.cafe.worked = true
    j.next = start + 18
    offer(s, j, 2, 8, '赶车的顾客', start + 16)
  }
  s.message = title + ' 已开始，' + clock(j.end) + ' 下班。'
}
function close(s: GameState, j: Job, completed: boolean) {
  s.decision = ''
  s.job = null
  if (j.kind !== 'stall') {
    if (!completed) {
      if (j.kind === 'cafe') remember(s, '老王', '这次没做完约好的班，得临时找人。', -1)
      say(s, j.title, '提前离开，未完成两小时，不计工资。')
      return
    }
    if (j.kind === 'cafe') remember(s, '老王', '你守完了两小时的班，愿意介绍你给林姐。', 2)
    else s.deliveries++
    s.wages += 40
    money(s, j.title + ' · 工资', 40)
    say(s, j.title, (j.kind === 'cafe' ? '代店收款 ' + j.revenue + ' 元。' : '') + '完成两小时，工资 40 元已到账。')
    return
  }
  const net = j.revenue - j.fee - (j.cost - s.stockCost)
  const summary = '售出 ' + j.sold + ' 杯，收 ' + j.revenue + ' 元，摊费 ' + j.fee + ' 元。已售毛利扣摊费后 ' + net +
    ' 元' + (s.stock ? '，若余货全部报损则为 ' + (net - s.stockCost) + ' 元。' : '。')
  say(s, j.title, summary)
  learn(s, '需求与选址', summary + ' 经过 ' + j.passed + ' 人次，嫌贵 ' + j.tooDear + ' 人，改去别摊 ' + j.competing +
    ' 人，没等到 ' + j.impatient + ' 人。客流多未必成交多，站前比河边贵 12 元。')
  if (j.alternative && completed) learn(s, '机会成本', '开摊时也能接两小时配送，净赚 40 元。如果配送是你最想选的替代方案，这笔收入就是摆摊的机会成本。'
    + ' 本次摆摊用了 ' + (Math.floor(s.minute)-j.start) + ' 分钟，扣掉已售商品成本和摊费后赚了 ' + net +
    ' 元。' + (s.stock ? '余货还压着 ' + s.stockCost + ' 元。' : '提前卖完还可以另作安排。'))
  if (j.shared) learn(s, '合作收益', '与阿岚合摊，你付了 9 元，省下 9 元。' + j.competing + ' 人改去别摊。合摊省下的费用能否抵过竞争？')
}

// 来客由街口、日期、分钟决定。切换操作方式或读档不会重抽一批人。
function customer(s: GameState, j: Job, t: number) {
  if (j.kind === 'cafe') {
    j.next = t + 18
    if (!j.order && s.cafe.stock) offer(s, j, Math.min(t % 3 ? 1 : 2, s.cafe.stock), 8, '街坊', t + 12)
    return
  }
  const station = j.site === 'station'
  const peak = station ? t < 600 : t >= 1020 && t < 1260
  const quiet = station ? t >= 1020 : t < 600
  const gap = (peak ? 4 : quiet ? 12 : 7) + (rain(s) ? 4 : 0)
  j.next = t + gap
  j.passed += peak ? 4 : quiet ? 2 : 3
  const roll = (t * 37 + s.day * 13 + (station ? 7 : 0)) % 101
  if (roll < 9 || !s.stock) return
  const maxPrice = 7 + (roll % 5)
  if (s.price > maxPrice) { j.tooDear++; return }
  const rival = j.site === 'river' && t >= 1080 && t < 1200 && s.lan.stock > 0
  if (rival && (s.lan.price < s.price || (s.lan.price === s.price && roll % 3 === 0))) {
    j.competing++
    return
  }
  if (j.order) { j.impatient++; return }
  const local = s.friends.小许.trust > 0 && roll % 4 === 0
  const qty = Math.min(s.stock, roll % 5 === 0 ? 2 : 1)
  offer(s, j, qty, s.price, local ? '小许介绍的熟客' : station ? '通勤客' : '散步的街坊',
    Math.min(j.end, t + (local ? 14 : station ? 7 : 10)))
}
const groupBuyer = (minute: number) => minute < 720 ? '晨练队' : minute < 1080 ? '骑行队' : '夜跑队'
function workMinute(s: GameState, j: Job, t: number) {
  if (t >= j.end) return close(s, j, true)
  if (j.kind === 'delivery') return
  if (j.order && t >= j.order.expires) {
    j.impatient++
    j.order = null
    s.message = '客人赶时间走了，留的货已放回。'
  }
  if (j.auto && j.order) packOrPay(s, j, j.order)
  if (j.kind === 'stall') {
    if (!s.stock) return close(s, j, true)
    if (!j.offered && !j.order && j.end - t <= 20 && s.stock <= 12 && j.end - t > s.stock + 1) {
      j.offered = true
      s.decision = groupBuyer(t) + '想按每杯 6 元买下剩余 ' + s.stock + ' 杯，共 ' + s.stock * 6 + ' 元。离收摊还有 ' +
        (j.end - t) + ' 分钟，接这一单吗？'
      s.message = s.decision
      return
    }
  }
  if (t >= j.next && t < j.end - 2) customer(s, j, t)
}
function marketMinute(s: GameState, t: number) {
  const w = s.wholesale, lan = s.lan
  if (s.hold && t >= s.hold.until) {
    w.stock += s.hold.qty
    s.hold = null
    remember(s, '林姐', '上次的留货没来拿，已重新上架。', -1)
    say(s, '林姐', '留货到期了，已放回货架。下次来按当天价。')
  }
  if (s.cafe.booked === s.day && t === 481) {
    s.cafe.booked = 0
    remember(s, '老王', '约好的早班没来，下次记得提前说。', -1)
    say(s, '老王', '过了报到时间，我先找别人顶班了。')
  }
  if (t === 600) lan.cash += 40
  if (t === 690) {
    const wholesale = w.price * 20
    const net = (rain(s) ? 11 : 18) * 8 - wholesale - 18
    if (net > 40 && lan.cash >= wholesale + 18 && !s.bookings.some(b => b.site === 'river')) {
      if (w.stock < 20) w.requested += 20 - w.stock
      else if (reserveSpot(s, 'river', '阿岚')) {
        stockOut(s, 20)
        lan.stock = 20
        lan.cash -= wholesale
        lan.plan = '夜市'
        lan.price = 8
      }
    }
  }
  if (t === 720) w.stock += w.replenishment
  if (t === 810 && s.cafe.worked && s.friends.老王.trust >= 2 && !s.cafe.referred) {
    s.cafe.referred = true
    remember(s, '林姐', '老王订货时提起你，说你守信。')
    say(s, '林姐', '老王刚夸你守信。以后小箱鲜饮可以先拿走，第二天来结账。')
  }
  if (t === 1000 && s.friends.阿岚.trust && lan.plan === '夜市')
    say(s, '阿岚 · 转述', '我订了河边晚摊。听说下午的货不多了，最好再问问林姐。')
  if (t === 1111) {
    const b = s.bookings.find(b => b.owner === '我')
    if (b) {
      s.bookings = s.bookings.filter(x => x !== b)
      say(s, titles[b.site], '超过报到时间，摊位已放开，预付摊费不退。')
    }
  }
  if (t >= 1080 && t < 1200 && lan.stock && t % 6 === 0) {
    const rival = s.job?.site === 'river' && s.job.kind === 'stall'
    if (rival) lan.price = Math.max(w.price + 2, Math.min(8, s.price))
    if (!rival || t % 18 !== 0) {
      lan.stock--
      lan.cash += lan.price
      lan.sales++
    }
  }
  if (t === 1200) {
    if (lan.plan === '配送') lan.cash += 40
    lan.plan = '歇业'
    s.bookings = s.bookings.filter(b => b.owner !== '阿岚')
  }
}
function nextDay(s: GameState) {
  const w = s.wholesale
  const loss = s.stockCost
  if (s.stock) say(s, '日结', '鲜饮 ' + s.stock + ' 杯已过期，成本 ' + loss + ' 元已在进货时确认，不再扣款。')
  const { revenue, purchases, fees } = s.trade
  if (purchases || fees) {
    const profit = revenue - purchases - fees
    const report = '营业额 ' + revenue + ' 元，进货 ' + purchases + ' 元（含报损 ' + loss +
      ' 元），摊费 ' + fees + ' 元，经营净额 ' + profit + ' 元。'
    say(s, '经营日结', report)
    learn(s, '利润和现金流', report + '现金 ' + s.cash + ' 元，减去货款、欠租和下期房租后余 ' +
      (s.cash - s.credit - s.debt - 140) + ' 元。')
  }
  w.shortDays = w.requested ? w.shortDays + 1 : 0
  if (w.shortDays >= 2) w.price = Math.min(6, w.price + 1)
  else if (w.stock >= 20) w.price = Math.max(4, w.price - 1)
  w.replenishment = Math.min(30, Math.max(10, w.replenishment + (w.requested ? 10 : w.stock > 10 ? -10 : 0)))
  w.stock = 30
  w.requested = 0
  s.trade = { revenue: 0, purchases: 0, fees: 0 }
  s.stock = s.stockCost = s.meals = s.deliveries = 0
  s.lan = { cash: s.lan.cash - 20, sales: 0, plan: '配送', price: 8, stock: 0 }
  s.cafe.stock = 10
  s.cafe.worked = false
  s.day++
  s.minute = 420
  s.weather = forecast[(s.day - 1) % forecast.length]
  s.energy = 100
  s.message = '第 ' + s.day + ' 天 · ' + s.weather + '。' + (loss ? '昨晚余货报损 ' + loss + ' 元。' : '早上好！')
  if (s.credit && s.day === s.due + 1) {
    remember(s, '林姐', '说好了昨天结账，到现在还没收到货款。', -2)
    say(s, '林姐', '昨天的 ' + s.credit + ' 元还没收到，来店里结清吧。')
    learn(s, '商业信用', '赊购把付款时间推迟到第 ' + s.due + ' 天。逾期后，林姐对你的信任下降了。')
  }
  if (s.day === s.rentDay) {
    s.rentDay += 7
    if (s.cash >= 140) {
      money(s, '安和里 · 一周房租', -140)
      say(s, '房东', '续租 140 元已收。下次是第 ' + s.rentDay + ' 天。')
    } else {
      s.debt += 140
      say(s, '房东', '房租先记账，合计欠 ' + s.debt + ' 元，还差 ' + (s.debt - s.cash) + ' 元。攒够了回家补交。')
    }
  }
  if (s.day % 30 === 1 && s.day > 1)
    say(s, '月末小结', '搬来 ' + (s.day - 1) + ' 天，累计短工收入 ' + s.wages + ' 元，卖出 ' + s.sales + ' 杯，现有 ' + s.cash + ' 元。')
}
function elapse(s: GameState, minutes: number) {
  const target = Math.min(1380, s.minute + minutes)
  while (Math.floor(s.minute) < Math.floor(target)) {
    const t = Math.floor(s.minute) + 1
    s.minute = t
    marketMinute(s, t)
    const j = s.job
    if (j) workMinute(s, j, t)
    if (t >= 1380) return nextDay(s)
    if (s.decision || (j && !s.job)) return
  }
  s.minute = target
}
export function advance(state: GameState, minutes: number): GameState {
  if (state.decision || !(minutes > 0)) return state
  if (Math.floor(state.minute + minutes) === Math.floor(state.minute)) return { ...state, minute: state.minute + minutes }
  const s = structuredClone(state)
  elapse(s, minutes)
  return s
}

type Add = (id: string, label: string, run: () => void, disabled?: string | false) => void
function workPanel(s: GameState, j: Job, add: Add) {
  const remaining = j.end - Math.floor(s.minute)
  const time = clock(j.start) + '–' + clock(j.end) + ' · 还剩 ' + remaining + ' 分钟'
  if (s.decision) {
    const qty = s.stock
    function bargain(yes: boolean) {
      const buyer = groupBuyer(s.minute)
      learn(s, '边际分析与沉没成本', '剩 ' + qty + ' 杯，' + buyer + '出 ' + qty * 6 + ' 元。若继续按 ' + s.price +
        ' 元卖，至少要卖 ' + Math.ceil(qty * 6 / s.price) + ' 杯才能达到这个收入。摊费已付，不影响这次取舍。你' + (yes ? '接了单。' : '选择等客。'))
      s.decision = ''
      if (yes) offer(s, j, qty, 6, buyer, j.end)
      s.message = yes ? buyer + '等你把货装好。' : '继续按原价卖。'
    }
    add('accept', '接整单 · 共 ' + qty * 6 + ' 元', () => bargain(true))
    add('reject', '继续按标价等客', () => bargain(false))
    return time + '\n' + s.decision
  }
  const o = j.order
  if (o && !j.auto) {
    const packing = o.packed < o.qty
    add((packing ? 'pack:' : 'pay:') + o.id + ':' + o.packed,
      packing ? '取货装袋 · 第 ' + (o.packed + 1) + ' 杯' : '交付收款 · ' + o.qty * o.price + ' 元', () => {
        packOrPay(s, j, o)
        elapse(s, 1)
      })
  }
  if (j.kind !== 'delivery') {
    add(j.auto ? 'manual' : 'auto', j.auto ? '自己接手' : '交给角色自动操作', () => {
      j.auto = !j.auto
      s.message = j.auto ? '角色会按原单继续打包和收款。' : '换你来，订单进度已保留。'
    })
    if (!o && !j.auto) add('wait', '等下一位客人', () => {
      while (s.job && !s.decision && !j.order) elapse(s, 1)
    })
  }
  add('finish', j.kind === 'delivery' ? '快进完成配送' : '自动快进至重要选择或结束', () => {
    j.auto = true
    elapse(s, remaining)
  })
  if (j.kind === 'stall') prices(s, add)
  add('leave', j.kind === 'stall' ? '提前收摊 · 摊费不退' : '提前离开 · 放弃工资', () => close(s, j, false))
  if (j.kind === 'delivery') return time + '\n按街区路线派送中，送完净赚 40 元。'
  const stock = j.kind === 'cafe' ? s.cafe.stock : s.stock
  const status = o ? o.buyer + ' · ' + o.qty + ' 杯 × ' + o.price + ' 元，袋中 ' + o.packed + ' 杯，等到 ' + clock(o.expires)
    : stock ? '等客中，售出 ' + j.sold + ' 杯。' : '鲜饮售罄，等收班。'
  return [time + (j.auto ? ' · 自动' : ' · 手动'), status,
    '未预留 ' + (stock - (o?.qty ?? 0)) + ' 杯 · ' +
    (j.kind === 'cafe' ? '店收 ' + j.revenue + ' 元，完班工资 40 元' :
      '收 ' + j.revenue + ' 元 · 摊费 ' + j.fee + ' 元 · 标价 ' + s.price + ' 元')].join('\n')
}
function prices(s: GameState, add: Add) {
  for (const n of [-1, 1]) {
    const p = s.price + n
    if (p >= 6 && p <= 12) add(n < 0 ? 'down' : 'up', (n < 0 ? '降' : '涨') + '至 ' + p + ' 元/杯', () => {
      s.price = p
      s.message = '新顾客按 ' + p + ' 元询价，已接订单价格不变。'
    })
  }
}
function menu(s: GameState, site: Site, id?: string): Panel {
  // 查询和执行使用同一组前置条件。先收齐菜单再执行，避免一次点击匹配两个阶段。
  const actions: Choice[] = []
  const handlers = new Map<string, () => void>()
  const add: Add = (key, label, run, disabled) => {
    actions.push(disabled ? { id: key, label, disabled } : { id: key, label })
    handlers.set(key, disabled ? () => { s.message = disabled } : run)
  }
  const t = Math.floor(s.minute)
  let title = titles[site], text = ''
  const insufficient = (cash: number) => s.cash < cash && '还差 ' + (cash - s.cash) + ' 元'
  const tired = s.energy < 20 && '精力不足，回家休息或吃饭'
  const late = t > 1260 && '21 点以后来不及做满两小时'
  function talk(who: Person, line: string) {
    const f = s.friends[who]
    add('talk' + who, '和' + who + '聊聊', () => {
      if (f.last !== s.day) {
        remember(s, who, line)
        f.last = s.day
      }
      say(s, who, line)
    })
  }
  function meal(cost: number) {
    add('meal', cost === 20 ? '在家备餐 · 20 元' : '吃份简餐 · 10 元', () => {
      money(s, '生活 · 餐食', -cost)
      s.energy = Math.min(100, s.energy + cost * 2)
      s.meals += cost
      elapse(s, 15)
      s.message = '吃好了，精力 ' + s.energy + '。'
    }, insufficient(cost) || (s.meals >= 20 && '今天已用过餐') || (t > 1365 && '太晚了，早点休息'))
  }
  const deliver = () => add('delivery', '接配送 · 2 小时赚 40 元', () => begin(s, 'delivery', site),
    late || tired || (s.deliveries >= 2 && '今天的两趟已送完'))
  if (s.job) {
    title = s.job.title
    text = s.job.site === site ? workPanel(s, s.job, add) : '请先到' + titles[s.job.site] + '，完成或结束手头的活。'
  } else if (site === 'home') {
    text = known(s) + '\n首周已付，之后每周 140 元。今天吃饭花了 ' + s.meals + ' 元。'
    if (s.debt) add('repay', '补一周房租 · 140 元', () => {
      money(s, '安和里 · 补租', -140)
      s.debt -= 140
      say(s, '房东', '收到补租 140 元。还欠 ' + s.debt + ' 元。')
    }, insufficient(140))
    if (t < 600 || t >= 1200) talk('阿岚', s.friends.阿岚.trust ?
      '午饭前我会去看进价。要是我订到河边晚摊，18 点来找我分摊。' : '谢你帮忙扶箱子！站前早上好卖，河边等傍晚再去。')
    meal(20)
    add('rest', '小睡 1 小时 · 精力 +30', () => {
      s.energy = Math.min(100, s.energy + 30)
      s.message = '睡了个好觉。'
      elapse(s, 60)
    })
    add('sleep', '睡到明早 07:00 · 余货报损', () => elapse(s, 1380 - s.minute))
    add('goal', '目标 · ' + (s.goal || '自由生活') + ' ↻', () => {
      s.goal = goals[(goals.indexOf(s.goal) + 1) % goals.length]
      s.message = s.goal ? '开始追踪 · ' + s.goal : '停止追踪，不影响已有约定。'
    })
  } else if (site === 'cafe') {
    text = s.cafe.worked ? '今天短班已结束。' : '老王：上午 11 点前能开班，做满两小时给 40 元。鲜饮 8 元一杯，收的钱记在店里。'
    add('shift', '确认并开始短班 · 40 元', () => begin(s, 'cafe', site),
      (s.cafe.worked && '今天的班已排完') || (t >= 660 && '已过开班时间') || tired)
    if (!s.cafe.booked && (s.cafe.worked || t >= 660)) add('bookShift', '约明早 7–8 点报到', () => {
      s.cafe.booked = s.day + 1
      say(s, '老王', '明早 8 点前来店里开班，还是两小时 40 元。')
    })
    if (s.cafe.booked) add('cancelShift', '和老王取消早班', () => {
      s.cafe.booked = 0
      say(s, '老王', '好，提前说了就行。我再找人。')
    })
    if (t < 780) {
      meal(10)
      talk('老王', s.friends.老王.trust < 0 ? '上次临时缺人了，这回帮我守完整班吧。' : '林姐中午补货。我下午找她订货，做完班替你说两句。')
    }
  } else if (site === 'wholesale') {
    const w = s.wholesale, p = w.price, small = p * 10 + 4
    const closed = t >= 1260 && '21 点打烊，明早 7 点到货'
    text = closed || '鲜饮现货 ' + w.stock + ' 杯 · 整箱每杯 ' + p + ' 元，小箱另加 4 元。12 点补货，21 点打烊。'
    if (s.credit) add('repay', '结清货款 · ' + s.credit + ' 元', () => {
      money(s, '林姐 · 结清赊购', -s.credit)
      s.credit = 0
      s.due = 0
      remember(s, '林姐', '货款已付清。')
      say(s, '林姐', '钱收到了，下次还可以挂账。')
    }, insufficient(s.credit) || closed)
    if (!closed) {
      add('quote', '问价并记到手机', () => {
        if (s.phone.some(m => m.from === '林姐 · 报价' && m.day < s.day))
          learn(s, '供需与价格信号', '今天整箱每杯 ' + p + ' 元。林姐会先增加补货，连续两天有订单没满足才考虑涨价。售罄也可能刚好够卖。')
        say(s, '林姐 · 报价', '当时可售 ' + w.stock + ' 杯。10 杯 ' + small + ' 元，20 杯 ' + p * 20 + ' 元。询价不留货。')
      })
      const buy = (qty: number, cost: number, credit = false) => add(credit ? 'credit' : 'buy' + qty,
        (credit ? '赊购 ' : '现购 ') + qty + ' 杯 · ' + cost + ' 元' + (credit ? ' 明天付' : ''), () => {
          if (stockOut(s, qty)) takeGoods(s, qty, cost, credit)
        }, (w.stock < qty && '现货不足') || (!credit && insufficient(cost)))
      buy(10, small)
      buy(20, p * 20)
      if (s.cafe.referred && !s.credit) buy(10, small, true)
      if (s.hold) {
        const h = s.hold
        add('pickup', '取预订 ' + h.qty + ' 杯 · ' + h.qty * h.price + ' 元', () => {
          takeGoods(s, h.qty, h.qty * h.price)
          s.hold = null
        }, insufficient(h.qty * h.price))
      } else if (t < 1140) add('reserve', '留 6 杯 · 每杯 ' + p + ' 元，19 点前取', () => {
        if (stockOut(s, 6)) {
          s.hold = { qty: 6, price: p, until: 1140 }
          say(s, '林姐 · 确认单', '6 杯已留好，每杯 ' + p + ' 元。19 点前取货时付 ' + 6 * p + ' 元。')
        }
      }, w.stock < 6 && '现货不足')
      if (w.stock < 10 && !s.phone.some(m => m.from === '缺货登记' && m.day === s.day))
        add('request', '登记缺货 · 想要 10 杯', () => {
          w.requested += 10 - w.stock
          say(s, '缺货登记', '林姐会参考今天没能满足的需求调整明天补货量。未预订，不扣款。')
        })
      talk('林姐', s.cafe.referred ? '老王介绍来的，我放心。小箱可以先提货，明天来结。' : '先卖少量试试，贵点但压的钱少。留货过了七点就放回货架。')
    }
  } else if (site === 'bus') {
    text = '街区配送，每趟两小时，净报酬 40 元。每天最多两趟，当天已完成 ' + s.deliveries + ' 趟。'
    deliver()
    talk('小许', s.friends.小许.trust ? '我跟同事提过你了。遇见他们，打包慢点也肯等。' : '常在这儿见你。下班后大家爱去河边散散步。')
    add('wait', '等一班车 · 15 分钟', () => elapse(s, 15))
  } else {
    const b = s.bookings.find(x => x.site === site)
    const own = b?.owner === '我'
    const shared = b?.owner === '阿岚' && s.friends.阿岚.trust > 0 && t >= 1080
    const fee = site === 'station' ? 30 : 18
    const clashes = b && t < 1200 && t + 120 > 1080
    const usingBooking = own && t >= 1080
    const pay = usingBooking ? 0 : shared ? 9 : fee
    text = (site === 'river' ? '傍晚散步的人多，雨天偏冷清。' : '早上赶车的人多，等不久。') +
      '两小时 ' + fee + ' 元。\n手中 ' + s.stock + ' 杯，标价 ' + s.price + ' 元。' +
      (b ? '18–20 点已由' + b.owner + '预订。' : '晚摊可订。')
    add('open', (shared ? '与阿岚合摊' : '摆摊两小时') + (pay ? ' · 付 ' + pay + ' 元' : ' · 已付费'), () => {
      if (usingBooking) s.bookings = s.bookings.filter(x => x !== b)
      if (pay) {
        s.trade.fees += pay
        money(s, titles[site] + ' · 摊费', -pay)
      }
      if (shared) {
        s.lan.cash += pay
        remember(s, '阿岚', '今晚合摊，各付 9 元，各卖各的。')
      }
      begin(s, 'stall', site, usingBooking ? fee : pay, shared)
    }, late || tired || (clashes && !usingBooking && !shared && '与晚摊冲突，换个时段或找阿岚商量') ||
      (!s.stock && '先到林姐批发部进货') || insufficient(pay))
    prices(s, add)
    if (t < 1080 && !b && !s.bookings.some(x => x.owner === '我'))
      add('book', '订晚摊 · 预付 ' + fee + ' 元', () => {
        if (reserveSpot(s, site, '我')) say(s, titles[site], '晚摊已订，18:00–18:30 报到。逾时摊费不退。')
      }, insufficient(fee))
    if (b?.owner === '阿岚' && t >= 1080) talk('阿岚', '一起摆吧，摊费对半分，每人 9 元。我的鲜饮卖 ' + s.lan.price + ' 元。')
    deliver()
  }
  if (id !== undefined) {
    const run = handlers.get(id)
    if (run) run()
    else s.message = '这项操作已经不可用，请查看当前安排。'
  }
  return { title, text, actions }
}
export function getPanel(s: GameState, site: Site): Panel {
  return menu(s, site)
}
export function act(state: GameState, site: Site, id: string): GameState {
  const s = structuredClone(state)
  menu(s, site, id)
  return s
}
