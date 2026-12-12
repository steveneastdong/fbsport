// 冠军盘引擎：每个联赛按「赛季」滚动（演示用缩短为 1~2 小时一季）。
// 赛季截止时停止投注并公布最终排名，冠军/前四/降级/进决赛等盘口据此结算。
// 排名由赛季 ID 确定性生成（Plackett-Luce 按实力抽样），刷新后一致。

import { LEAGUES, SPORTS, rng } from './data.js'
import { ES_GAMES, ES_LEAGUES } from './esports.js'

export const OUT_BASE = 3_000_000_000
const SEASON_SPAN = 1_000_000
const MIN = 60000
const LEN = { 1: 120 * MIN, 2: 90 * MIN, 3: 60 * MIN } // 足球 / 篮球 / 网球；电竞 90 分钟
const KEEP_CLOSED = 10 * MIN

// 联赛列表（体育 + 电竞）
export const OUT_LEAGUES = []
for (const s of SPORTS.filter((x) => x.id <= 3))
  for (const lg of LEAGUES[s.id]) OUT_LEAGUES.push({ sportId: s.id, name: lg.name, color: lg.color, teams: lg.teams, len: LEN[s.id] })
for (const g of ES_GAMES)
  for (const lg of ES_LEAGUES[g.id]) OUT_LEAGUES.push({ sportId: g.id, section: 'esports', name: lg.name, color: g.color, teams: lg.teams, len: 90 * MIN })
OUT_LEAGUES.forEach((L, i) => {
  L.gi = i
  L.offset = ((i * 23) % (L.len / MIN)) * MIN
})

// 每个项目的附加玩法：在最终排名中取一个名次区间
function extraMarkets(L) {
  const n = L.teams.length
  if (L.section === 'esports') return [{ id: 'final', name: 'Reach the Final', from: 0, to: 2 }]
  if (L.sportId === 1)
    return [
      { id: 'top4', name: 'Top 4', from: 0, to: Math.min(4, n - 2) },
      { id: 'relegate', name: 'Relegation', from: n - (n >= 8 ? 3 : 1), to: n },
    ]
  return [{ id: 'final', name: L.sportId === 3 ? 'Reach the Final' : 'Reach the Final', from: 0, to: 2 }]
}

export const isOutrightId = (id) => {
  const n = Number(id)
  return Number.isInteger(n) && n >= OUT_BASE && n < OUT_BASE + OUT_LEAGUES.length * SEASON_SPAN
}
const idOf = (gi, n) => OUT_BASE + gi * SEASON_SPAN + n

const cache = new Map()
// 赛季静态信息：实力、最终排名、各玩法开盘概率
export function getSeason(id) {
  id = Number(id)
  if (cache.has(id)) return cache.get(id)
  if (!isOutrightId(id)) return null
  const gi = Math.floor((id - OUT_BASE) / SEASON_SPAN)
  const L = OUT_LEAGUES[gi]
  const n = (id - OUT_BASE) % SEASON_SPAN // 赛季序号（1 小时一季也要百年才溢出）
  const rand = rng(id * 13 + 7)
  const w = L.teams.map(() => 0.25 + rand() * (rand() < 0.3 ? 2.6 : 1))
  const sample = (r) => {
    const left = w.map((x, i) => [x, i])
    const order = []
    while (left.length) {
      let u = r() * left.reduce((a, b) => a + b[0], 0)
      let k = 0
      while (k < left.length - 1 && (u -= left[k][0]) > 0) k++
      order.push(left.splice(k, 1)[0][1])
    }
    return order
  }
  const ranking = sample(rand)
  const markets = [{ id: 'outright', name: 'Winner', from: 0, to: 1 }, ...extraMarkets(L)]
  // 开盘概率：蒙特卡洛估计每队落在各名次区间的概率
  const mc = rng(id * 31 + 3)
  const N = 1500
  const cnt = markets.map(() => L.teams.map(() => 0))
  for (let t = 0; t < N; t++) {
    const o = sample(mc)
    markets.forEach((mk, j) => {
      for (let p = mk.from; p < mk.to; p++) cnt[j][o[p]]++
    })
  }
  const s = {
    id,
    gi,
    n,
    sportId: L.sportId,
    section: L.section,
    league: L.name,
    leagueColor: L.color,
    teams: L.teams,
    openTime: n * L.len + L.offset,
    deadline: (n + 1) * L.len + L.offset,
    ranking,
    markets: markets.map((mk, j) => ({
      ...mk,
      p0: cnt[j].map((c) => Math.max(0.004, c / N)),
      hit: L.teams.map((_, i) => {
        const pos = ranking.indexOf(i)
        return pos >= mk.from && pos < mk.to
      }),
    })),
  }
  if (cache.size > 500) cache.delete(cache.keys().next().value)
  cache.set(id, s)
  return s
}

// 赛季进行中赔率逐步向最终结果收敛（模拟积分榜变化），每 30 秒一跳
function oddsAt(s, mk, i, now) {
  const f = Math.min(1, Math.max(0, (now - s.openTime) / (s.deadline - s.openTime)))
  const w = 0.7 * Math.pow(f, 1.6)
  const target = mk.hit[i] ? 1 : 0
  const tick = Math.floor(now / 30000)
  const noise = 1 + 0.03 * Math.sin(tick * 0.7 + i * 1.9 + s.id % 97)
  const p = Math.min(0.97, Math.max(0.002, ((1 - w) * mk.p0[i] + w * target) * noise))
  return Math.round(Math.min(501, Math.max(1.01, 1 / (p * 1.12))) * 100) / 100
}

export function makeOutright(id, now = Date.now()) {
  const s = getSeason(id)
  if (!s) return null
  const order = s.teams.map((_, i) => i).sort((a, b) => s.markets[0].p0[b] - s.markets[0].p0[a])
  const m = {
    id: s.id,
    outright: true,
    section: s.section,
    sportId: s.sportId,
    league: s.league,
    leagueColor: s.leagueColor,
    home: `${s.league} Outright`,
    away: '',
    openTime: s.openTime,
    startTime: s.deadline, // 截止时间
    markets: s.markets.map((mk) => ({
      id: mk.id,
      group: 'outright',
      name: mk.name,
      cols: s.section === 'esports' ? 2 : 1,
      lines: [{ main: true, sels: order.map((i) => ({ id: `${s.id}:${mk.id}:${i}`, name: s.teams[i], odds: 0 })) }],
    })),
  }
  updateOutright(m, now, true)
  return m
}

export function updateOutright(m, now, force) {
  const s = getSeason(m.id)
  const closed = now >= s.deadline
  if (closed && m.status === 'closed') return
  const bucket = Math.floor(now / 30000)
  if (!force && !closed && bucket === m._bucket) return
  m._bucket = bucket
  m.status = closed ? 'closed' : 'outright'
  m.locked = closed
  if (closed) m.result = outrightResult(m.id)
  s.markets.forEach((mk, j) => {
    for (const sel of m.markets[j].lines[0].sels) {
      const i = Number(sel.id.split(':')[2])
      const o = oddsAt(s, mk, i, now)
      if (sel.odds && o !== sel.odds) {
        sel.trend = o > sel.odds ? 'up' : 'down'
        sel.trendAt = now
      }
      sel.odds = o
      sel.closed = closed
    }
  })
}

// 结算：截止前返回 null
export function resolveOutright(selId, now = Date.now()) {
  const [id, mk, idx] = selId.split(':')
  const s = getSeason(id)
  if (!s) return 'void'
  if (now < s.deadline) return null
  const market = s.markets.find((x) => x.id === mk)
  if (!market) return 'void'
  return market.hit[Number(idx)] ? 'win' : 'lose'
}

export function outrightResult(id) {
  const s = getSeason(id)
  if (!s) return null
  return {
    ranking: s.ranking.map((i) => s.teams[i]),
    markets: s.markets.map((mk) => ({ id: mk.id, name: mk.name, teams: s.ranking.filter((i) => mk.hit[i]).map((i) => s.teams[i]) })),
  }
}

// 当前开放的赛季（以及刚截止、仍需展示的赛季）
export function outrightWindowIds(now = Date.now()) {
  const ids = []
  for (const L of OUT_LEAGUES) {
    const n = Math.floor((now - L.offset) / L.len)
    ids.push(idOf(L.gi, n))
    if (now - (n * L.len + L.offset) < KEEP_CLOSED) ids.push(idOf(L.gi, n - 1))
  }
  return ids
}

// 某时间段内截止的赛季（赛果页）
export function outrightsEndedBetween(from, to) {
  const list = []
  for (const L of OUT_LEAGUES) {
    for (let n = Math.floor((from - L.offset) / L.len) - 1; n <= Math.floor((to - L.offset) / L.len); n++) {
      const end = (n + 1) * L.len + L.offset
      if (end > from && end <= to) list.push(getSeason(idOf(L.gi, n)))
    }
  }
  return list.sort((a, b) => b.deadline - a.deadline)
}
