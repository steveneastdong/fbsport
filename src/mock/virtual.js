import { shuffle } from './data.js'
// VR 体育模拟引擎：按固定时间表滚动出赛事，结果由赛事 ID 确定性生成，
// 因此刷新页面后仍能复现同一场比赛并自动结算注单。

export const VR_SPORTS = [
  { key: 'football', name: 'Football', icon: 'football' },
  { key: 'horse', name: 'Horses', icon: 'horse' },
  { key: 'dog', name: 'Greyhounds', icon: 'dog' },
]

export const VR_FOOTBALL_LEAGUES = [
  { name: 'Virtual Italy League', teams: ['Milan', 'Turin', 'Rome', 'Naples', 'Florence', 'Bologna', 'Genoa', 'Verona', 'Udine', 'Venice'] },
  { name: 'Virtual Spain League', teams: ['Madrid', 'Barcelona', 'Seville', 'Valencia', 'Bilbao', 'Villarreal', 'Getafe', 'Vigo', 'Pamplona', 'Cadiz'] },
  { name: 'Virtual Champions League', teams: ['London', 'Munich', 'Paris', 'Amsterdam', 'Lisbon', 'Porto', 'Dortmund', 'Manchester', 'Glasgow', 'Bruges'] },
  { name: 'Virtual England League', teams: ['London', 'Brighton', 'Leeds', 'Newcastle', 'Manchester', 'Liverpool', 'Everton', 'Fulham', 'Wolves', 'Arsenal'] },
]

const HORSES = ['Gale', 'Red Hare', 'Moon Chaser', 'Snow Tread', 'Swallow', 'Thunder', 'Gold Saddle', 'Galaxy', 'Meteor', 'Blaze', 'Blue Steed', 'Black Dapple']
const DOGS = ['Lightning', 'Whirlwind', 'Panther', 'Silver Fox', 'Rocket', 'Tiger', 'Dart', 'Bean', 'Dash', 'Lucky']

// 时间表（毫秒）
export const FOOTBALL_CYCLE = 180000 // 每 3 分钟开一轮
export const FOOTBALL_LIVE = 90000 // 比赛模拟 90 秒（1 秒 = 1 分钟）
export const RACE = {
  horse: { cycle: 120000, live: 30000, runners: 8, names: HORSES, prefix: 'vh', track: 'Royal Turf Track' },
  dog: { cycle: 90000, live: 20000, runners: 6, names: DOGS, prefix: 'vd', track: 'Starlight Dog Track' },
}

function rng(seed) {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}
const r2 = (n) => Math.round(n * 100) / 100
const cache = new Map()
function memo(id, fn) {
  if (!cache.has(id)) {
    if (cache.size > 400) cache.delete(cache.keys().next().value)
    cache.set(id, fn())
  }
  return cache.get(id)
}

function poisson(rand, lambda) {
  let k = 0
  let p = Math.exp(-lambda)
  let s = p
  const u = rand()
  while (u > s && k < 8) {
    k++
    p *= lambda / k
    s += p
  }
  return k
}

const roundOdds = (p, m = 1.07) => r2(Math.max(1.01, 1 / (p * m)))

// ---------- VR 足球 ----------
export function footballRoundNo(now = Date.now()) {
  return Math.floor(now / FOOTBALL_CYCLE)
}
export function roundLabel(round) {
  return `Round ${(round % 38) + 1}`
}

export function getFootballRound(leagueIdx, round) {
  const lg = VR_FOOTBALL_LEAGUES[leagueIdx]
  const rand = rng(leagueIdx * 1000003 + round * 7919 + 17)
  const teams = shuffle(lg.teams, rand)
  const list = []
  for (let i = 0; i < teams.length; i += 2) list.push(getFootballMatch(`vf_${leagueIdx}_${round}_${i / 2}`, teams[i], teams[i + 1]))
  return list
}

function getFootballMatch(id, home, away) {
  return memo(id, () => {
    const [, l, r, i] = id.split('_').map(Number)
    const lg = VR_FOOTBALL_LEAGUES[l]
    if (!home) {
      const rand0 = rng(l * 1000003 + r * 7919 + 17)
      const teams = shuffle(lg.teams, rand0)
      home = teams[i * 2]
      away = teams[i * 2 + 1]
    }
    const rand = rng(l * 99991 + r * 131 + i * 7 + 3)
    const sh = 0.6 + rand() * 1.4
    const sa = 0.5 + rand() * 1.2
    const gh = poisson(rand, sh)
    const ga = poisson(rand, sa)
    const goals = []
    for (let k = 0; k < gh; k++) goals.push({ min: 1 + Math.floor(rand() * 90), side: 0 })
    for (let k = 0; k < ga; k++) goals.push({ min: 1 + Math.floor(rand() * 90), side: 1 })
    goals.sort((a, b) => a.min - b.min)

    // 由期望进球推算盘口
    const diff = sh - sa
    const line = Math.round(-diff * 4) / 4 / 1 // 主队让球
    const total = Math.round((sh + sa) * 2) / 2 + 0.5
    const pHome = 0.5 + Math.max(-0.08, Math.min(0.08, (diff + line) * 0.15))
    const pOver = 0.5 + Math.max(-0.08, Math.min(0.08, (sh + sa - total) * 0.2))
    const pd = 0.26
    const ph = (sh / (sh + sa)) * (1 - pd)
    const pa = 1 - pd - ph
    const kickoff = r * FOOTBALL_CYCLE
    const sid = (m, k) => `${id}:${m}:${k}`
    return {
      id,
      section: 'virtual',
      vrType: 'football',
      league: lg.name,
      round: r,
      home,
      away,
      kickoff,
      endAt: kickoff + FOOTBALL_LIVE,
      goals,
      final: [gh, ga],
      halfFinal: [goals.filter((g) => g.side === 0 && g.min <= 45).length, goals.filter((g) => g.side === 1 && g.min <= 45).length],
      markets: [
        { id: 'hcp', group: 'hcp', name: 'Handicap', cols: 2, lines: [{ main: true, sels: [{ id: sid('hcp', 0), name: 'home', line, odds: roundOdds(pHome, 1.05) }, { id: sid('hcp', 1), name: 'away', line: -line, odds: roundOdds(1 - pHome, 1.05) }] }] },
        { id: 'ou', group: 'ou', name: 'Over/Under', cols: 2, lines: [{ main: true, sels: [{ id: sid('ou', 0), name: 'over', line: total, odds: roundOdds(pOver, 1.05) }, { id: sid('ou', 1), name: 'under', line: total, odds: roundOdds(1 - pOver, 1.05) }] }] },
        { id: '1x2', group: 'win', name: '1X2', cols: 3, lines: [{ main: true, sels: [{ id: sid('1x2', 0), name: 'home', odds: roundOdds(ph) }, { id: sid('1x2', 1), name: 'draw', odds: roundOdds(pd) }, { id: sid('1x2', 2), name: 'away', odds: roundOdds(pa) }] }] },
        { id: '1x21h', group: 'win', name: '1st Half 1X2', cols: 3, lines: [{ main: true,
          sels: ['home','draw','away'].map((name, i) => ({ id: sid('1x21h', i), name, odds: roundOdds([ph * 0.8, pd + (ph + pa) * 0.2, pa * 0.8][i]) })) }] },
      ],
    }
  })
}

export function scoreAt(match, minute) {
  const s = [0, 0]
  for (const g of match.goals) if (g.min <= minute) s[g.side]++
  return s
}

// ---------- VR 赛马 / 赛狗 ----------
export function raceNo(type, now = Date.now()) {
  return Math.floor(now / RACE[type].cycle)
}

export function getRace(type, no) {
  const cfg = RACE[type]
  const id = `${cfg.prefix}_${no}`
  return memo(id, () => {
    const rand = rng(no * 48271 + (type === 'horse' ? 11 : 29))
    const names = shuffle(cfg.names, rand).slice(0, cfg.runners)
    const strength = names.map(() => 0.4 + rand() * 1.6)
    const sum = strength.reduce((a, b) => a + b, 0)
    const probs = strength.map((s) => s / sum)
    // 按实力加权抽样得出名次
    const order = []
    const left = probs.map((p, i) => ({ i, p }))
    while (left.length) {
      const tot = left.reduce((a, b) => a + b.p, 0)
      let u = rand() * tot
      let k = 0
      while (k < left.length - 1 && (u -= left[k].p) > 0) k++
      order.push(left[k].i)
      left.splice(k, 1)
    }
    const runners = names.map((name, i) => ({ no: i + 1, name, p: probs[i], phase: rand() * 6.28, freq: 5 + rand() * 6 }))
    const kickoff = no * cfg.cycle
    const sid = (m, k) => `${id}:${m}:${k}`
    // 前二（任一名次进入前二）概率近似
    const placeP = probs.map((p) => Math.min(0.92, p * 1.85))
    const oddP = runners.filter((r) => r.no % 2 === 1).reduce((a, r) => a + r.p, 0)
    const bigP = runners.filter((r) => r.no > cfg.runners / 2).reduce((a, r) => a + r.p, 0)
    return {
      id,
      section: 'virtual',
      vrType: type,
      league: cfg.track,
      no,
      home: `Race ${no % 1000000}`,
      away: '',
      kickoff,
      endAt: kickoff + cfg.live,
      runners,
      order: order.map((i) => i + 1), // 名次 → 号码
      markets: [
        { id: 'winner', group: 'race', name: 'Win', cols: 1, lines: [{ main: true, sels: runners.map((r, k) => ({ id: sid('winner', k), name: `#${r.no} ${r.name}`, runner: r.no, odds: roundOdds(r.p, 1.12) })) }] },
        { id: 'place', group: 'race', name: 'Place', cols: 1, lines: [{ main: true, sels: runners.map((r, k) => ({ id: sid('place', k), name: `#${r.no} ${r.name} Place`, runner: r.no, odds: roundOdds(placeP[k], 1.1) })) }] },
        { id: 'wodd', group: 'race', name: 'Winner Odd/Even', cols: 2, lines: [{ main: true, sels: [{ id: sid('wodd', 0), name: 'Winner Odd', odds: roundOdds(oddP, 1.05) }, { id: sid('wodd', 1), name: 'Winner Even', odds: roundOdds(1 - oddP, 1.05) }] }] },
        { id: 'wbig', group: 'race', name: 'Winner Over/Under', cols: 2, lines: [{ main: true, sels: [{ id: sid('wbig', 0), name: `Winner High (${cfg.runners / 2 + 1}-${cfg.runners})`, odds: roundOdds(bigP, 1.05) }, { id: sid('wbig', 1), name: `Winner Low (1-${cfg.runners / 2})`, odds: roundOdds(1 - bigP, 1.05) }] }] },
      ],
    }
  })
}

// 比赛进行中各选手位置（0~1），名次与 order 一致
export function racePositions(race, progress) {
  const t = Math.max(0, Math.min(1, progress))
  return race.runners.map((r) => {
    const rank = race.order.indexOf(r.no)
    const finish = 1 + rank * 0.045
    const wobble = 0.05 * Math.sin(Math.PI * t) * Math.sin(r.freq * t + r.phase)
    return Math.max(0, Math.min(1, t / finish + wobble * (1 - t)))
  })
}

// ---------- 通用 ----------
// Page from the last completed round. Results belong to the day they finished.
export function virtualResults(type, from, to, accept, limit = 60) {
  const football = type === 'football'
  const { cycle, live } = football ? { cycle: FOOTBALL_CYCLE, live: FOOTBALL_LIVE } : RACE[type]
  const rows = []
  for (let no = Math.floor((to - live) / cycle); no * cycle + live >= from; no--) {
    const events = football ? VR_FOOTBALL_LEAGUES.flatMap((_, index) => getFootballRound(index, no)) : [getRace(type, no)]
    for (const m of events) {
      if (!accept(m)) continue
      rows.push(m)
      if (rows.length >= limit) return rows
    }
  }
  return rows
}

export function isVirtualId(id) {
  return typeof id === 'string' && /^v[fhd]_/.test(id)
}

export function getVirtualById(id) {
  if (!isVirtualId(id)) return null
  if (id.startsWith('vf_')) return getFootballMatch(id)
  const no = Number(id.split('_')[1])
  return getRace(id.startsWith('vh_') ? 'horse' : 'dog', no)
}

function ahResult(v) {
  // v = 进球差 + 让球数，处理四分之一盘
  const frac = Math.abs(v * 4) % 2
  if (frac === 1) {
    const a = ahResult(v - 0.25)
    const b = ahResult(v + 0.25)
    if (a === b) return a
    const set = new Set([a, b])
    if (set.has('win')) return 'half_win'
    return 'half_lose'
  }
  return v > 0 ? 'win' : v < 0 ? 'lose' : 'push'
}

// 返回 win / half_win / push / half_lose / lose；比赛未结束返回 null
export function resolveSelection(selId, now = Date.now()) {
  const [matchId, marketId, k] = selId.split(':')
  const m = getVirtualById(matchId)
  if (!m || now < m.endAt) return null
  const idx = Number(k)
  if (m.vrType === 'football') {
    const [h, a] = marketId === '1x21h' ? m.halfFinal : m.final
    const mk = m.markets.find((x) => x.id === marketId)
    const s = mk.lines[0].sels[idx]
    if (marketId === 'hcp') return ahResult((idx === 0 ? h - a : a - h) + s.line)
    if (marketId === 'ou') return ahResult(idx === 0 ? h + a - s.line : s.line - (h + a))
    if (marketId === '1x2' || marketId === '1x21h') {
      const res = h > a ? 0 : h === a ? 1 : 2
      return res === idx ? 'win' : 'lose'
    }
    return 'lose'
  }
  const winner = m.order[0]
  const n = m.runners.length
  if (marketId === 'winner') return m.runners[idx].no === winner ? 'win' : 'lose'
  if (marketId === 'place') return m.order.slice(0, 2).includes(m.runners[idx].no) ? 'win' : 'lose'
  if (marketId === 'wodd') return (winner % 2 === 1) === (idx === 0) ? 'win' : 'lose'
  if (marketId === 'wbig') return (winner > n / 2) === (idx === 0) ? 'win' : 'lose'
  return 'lose'
}
