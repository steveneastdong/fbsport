// 赛事引擎：按固定赛程滚动生成比赛，比赛进程、比分、滚球赔率与结算结果
// 全部由「比赛 ID + 当前时间」确定性推导，刷新页面后仍一致。
// 接入真实后端时，这个文件由接口数据替换。

import { LEAGUES, SPORTS, rng, shuffle } from './data.js'
import { ES_GAMES, ES_LEAGUES } from './esports.js'

export const GAP = 30 * 60000 // 每个联赛每 30 分钟开一轮
const DENSE_WINDOW = 3 * 3600000 // 近三小时展示完整赛程，较远的按轮次采样
const EARLY_DAYS = 3

// ---------- 联赛与赛程 ----------
export const ALL_LEAGUES = []
// 比赛 ID 由联赛序号推导：后加的项目（id > 5）排在电竞之后，保证已有比赛 ID 不变
const pushSport = (s) => { for (const lg of LEAGUES[s.id]) ALL_LEAGUES.push({ sportId: s.id, name: lg.name, color: lg.color, teams: lg.teams, pairs: lg.pairs, perRound: 2 }) }
SPORTS.filter((s) => s.id <= 5).forEach(pushSport)
function pushGame(g) {
  for (const lg of ES_LEAGUES[g.id])
    ALL_LEAGUES.push({ sportId: g.id, name: lg.name, color: g.color, teams: lg.teams, perRound: 1, section: 'esports', bo: g.bo, mapWord: g.mapWord })
}
ES_GAMES.filter(g => g.id <= 105).forEach(pushGame)
SPORTS.filter((s) => s.id > 5).sort((a, b) => a.id - b.id).forEach(pushSport) // 按 id 而非展示顺序，调整菜单顺序不影响 ID
ES_GAMES.filter(g => g.id > 105).forEach(pushGame)
ALL_LEAGUES.forEach((l, i) => {
  l.gi = i
  l.offset = (Math.round(i * 7.3) % 30) * 60000
})

// 各项目比赛节奏（真实秒数）
const MODEL = {
  1: { kind: 'football', half: 450, ht: 60, xg: [2.2, 1.3], corners: true },
  4: { kind: 'football', half: 300, ht: 30, xg: [3.2, 1.6] },
  2: { kind: 'basket', q: 4, qGame: 12, qReal: 180, br: 20, ppm: 2.3 },
  5: { kind: 'basket', q: 4, qGame: 5, qReal: 150, br: 15, ppm: 3.0 },
  3: { kind: 'tennis', game: 25, setBreak: 20 },
  // 排球 / 乒乓球 / 羽毛球：逐分模拟。need 赢几局胜出（默认 3，即五局三胜），to 每局分数，last 决胜局分数，cap 封顶分（先到即胜），pt 每分真实秒数，avg 每局平均分数
  6: { kind: 'rally', to: 25, last: 15, pt: 3, br: 25, avg: 44, word: 'VSet' },
  7: { kind: 'rally', to: 11, last: 11, pt: 6, br: 20, avg: 19, word: 'Game' },
  8: { kind: 'rally', need: 2, to: 21, last: 21, cap: 30, pt: 4, br: 30, avg: 39, word: 'Game' },
  9: { kind: 'rally', need: 2, to: 21, last: 15, pt: 4, br: 25, avg: 35, word: 'VSet' }, // 沙滩排球
  // 足球类：内部统一按 0–90 分钟推进；parts 节数，mins 实际比赛分钟（时钟与进球时间按它换算）
  10: { kind: 'football', half: 240, ht: 30, xg: [4.6, 2.4], mins: 40 }, // 五人制足球 2×20
  12: { kind: 'football', half: 160, ht: 25, xg: [4.8, 2], mins: 60, parts: 3 }, // 冰球 3×20
  // 手球：沿用篮球的逐分钟得分模型，半场制、允许平局（独赢为三项）
  11: { kind: 'basket', q: 2, qGame: 30, qReal: 240, br: 30, ppm: 0.47, noise: 1, sdK: 0.72, halves: true, draw: true },
  // 台球：逐局模拟（每局一分即决出），edge 实力差放大倍数，unit 盘口按「局」命名
  // 棒球 / 板球：按半局 / 轮推进。half 每半局真实秒数；over 每轮真实秒数，rpo 每轮平均得分
  15: { kind: 'innings', game: 'baseball', inn: 9, half: 20, lam: 0.5 },
  16: { kind: 'innings', game: 'cricket', overs: 20, over: 9, br: 30, rpo: 7.6, sdo: 3.6, ov: -1, csd: 1 },
  17: { kind: 'innings', game: 'cricket', overs: 10, over: 7, br: 20, rpo: 9, sdo: 3.8, ov: 9, csd: 1.15 }, // 电子板球 T10
  // 美式足球 / 橄榄球：篮球模型 + 分段得分（gen），ev 每分钟得分事件概率；tieAdd 打平时加时得分
  18: { kind: 'basket', q: 4, qGame: 15, qReal: 120, br: 15, gen: 'nfl', ev: 0.071, sdK: 2.16, tieAdd: 3 },
  19: { kind: 'basket', q: 2, qGame: 40, qReal: 240, br: 30, gen: 'rugby', ev: 0.054, sdK: 1.81, halves: true, draw: true, step: 3, names: ['Point Handicap', 'Total Points O/U', 'Total Points Odd/Even'] },
  20: { kind: 'basket', q: 4, qGame: 8, qReal: 110, br: 15, ppm: 0.31, noise: 1, sdK: 0.66, draw: true }, // 水球 4×8
  21: { kind: 'football', half: 150, ht: 20, xg: [8.5, 3], mins: 60, parts: 3 }, // 地板球 3×20
  22: { kind: 'golf', hole: 20 }, // 高尔夫：18 洞两人对决，杆数少者胜
  // 格斗：fin 每回合终结（KO / 降服）概率，draw 判定打平概率，mins 每回合实际分钟
  29: { kind: 'fight', rounds: 3, round: 100, br: 15, fin: 0.2, mins: 5 }, // 综合格斗
  30: { kind: 'fight', rounds: 12, round: 28, br: 6, fin: 0.06, draw: 0.03, mins: 3 }, // 拳击
  31: { kind: 'rally', need: 6, to: 1, last: 1, cap: 1, pt: 30, br: 4, avg: 1, edge: 1, unit: 'frame', word: 'Leg', names: ['Leg Handicap', 'Total Legs O/U', 'Total Legs Odd/Even'] }, // 飞镖 十一局六胜
  // 赛车类两人对决：比完赛名次，名次小者胜。field 参赛人数，laps 圈数（自行车为公里），lap 每圈真实秒数，sd 名次波动
  23: { kind: 'race', field: 20, laps: 50, lap: 8, sd: 3.2 }, // 一级方程式
  24: { kind: 'race', field: 22, laps: 25, lap: 15, sd: 3.6 }, // 摩托车
  25: { kind: 'race', field: 150, laps: 180, lap: 2.2, sd: 18, km: true }, // 自行车（赛段）
  26: { kind: 'race', field: 27, laps: 80, lap: 5, sd: 4 }, // 赛车（IndyCar）
  // 预测 / 特别项目：是 / 否型事件，dur 事件时长（真实秒）
  32: { kind: 'binary', dur: 480 }, // 预测
  33: { kind: 'binary', dur: 480 }, // 特别项目
  27: { kind: 'basket', q: 4, qGame: 10, qReal: 150, br: 15, ppm: 2.0 }, // 奥运会（篮球）
  28: { kind: 'football', half: 400, ht: 50, xg: [2.0, 1.2], corners: true }, // 亚洲运动会（足球）
  13: { kind: 'rally', need: 5, to: 1, last: 1, cap: 1, pt: 45, br: 6, avg: 1, edge: 1, unit: 'frame', word: 'Frame' }, // 斯诺克 九局五胜
  14: { kind: 'rally', need: 6, to: 1, last: 1, cap: 1, pt: 32, br: 5, avg: 1, edge: 1, unit: 'frame', word: 'Frame' }, // 中式台球 十一局六胜
}
const GOLF_PARS = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 3, 4, 5, 4, 4, 3, 5, 4] // 标准杆 72
// 高尔夫每洞偏差 = round(μ + U(-1.3, 1.3))：按区间长度求取整后的精确均值与方差
function golfMoments(mu) {
  let m1 = 0
  let m2 = 0
  for (let k = -3; k <= 3; k++) {
    const p = Math.max(0, Math.min(k + 0.5, mu + 1.3) - Math.max(k - 0.5, mu - 1.3)) / 2.6
    m1 += k * p
    m2 += k * k * p
  }
  return { mean: m1, v: m2 - m1 * m1 }
}
const gauss = (rand) => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand())
const sigmoid = (x) => 1 / (1 + Math.exp(-x))
// 格斗：从已进行 t 回合起，到 L 回合仍未终结的概率
const fightSurvive = (mdl, t, L) => (L <= t ? 1 : Math.pow(1 - mdl.fin, L - t))
const modelOf = (sportId) => MODEL[sportId] || { kind: 'maps', mapReal: 240, gap: 30 }

// 比赛 ID = 轮次 k × 64 + 联赛序号 × 2 + 场次 j。每 64 只容纳 32 个联赛，第 33 个起整体加 HI 偏移（不影响已有 ID）
const HI = 500000000
const idOf = (k, gi, j) => (gi < 32 ? 0 : HI) + k * 64 + (gi % 32) * 2 + j
export function isEngineId(id) {
  const n = Number(id)
  return Number.isInteger(n) && n > 10000000 && n < 1000000000 // 冠军盘 ID 从 30 亿起
}

// ---------- 数学工具 ----------
const round2 = (n) => Math.round(n * 100) / 100
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
function poissonPmf(l, n = 10) {
  const out = []
  let p = Math.exp(-l)
  for (let k = 0; k <= n; k++) {
    out.push(p)
    p = (p * l) / (k + 1)
  }
  return out
}
function poissonSample(rand, l, cap = 10) {
  let k = 0
  let p = Math.exp(-l)
  let s = p
  const u = rand()
  while (u > s && k < cap) {
    k++
    p *= l / k
    s += p
  }
  return k
}
function erf(x) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x))
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)
  return x >= 0 ? y : -y
}
const Phi = (z) => 0.5 * (1 + erf(z / Math.SQRT2))
function hash(str) {
  let h = 0
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0
  return (h % 6283) / 1000
}

// 亚洲盘结果：v = 净胜 + 让球（四分之一盘拆两半）
export function ahResult(v) {
  const q = Math.round(v * 4)
  if (Math.abs(q) % 2 === 1) {
    const a = ahResult((q - 1) / 4)
    const b = ahResult((q + 1) / 4)
    if (a === b) return a
    return a === 'win' || b === 'win' ? 'half_win' : 'half_lose'
  }
  return q > 0 ? 'win' : q < 0 ? 'lose' : 'push'
}

// ---------- 静态比赛（由 ID 生成） ----------
const cache = new Map()
// 某一轮的对阵顺序（第 j 场 = teams[2j] vs teams[2j+1]）
function roundTeams(L, k) {
  const tr = rng(k * 131 + L.gi * 17 + 5)
  return shuffle(L.teams, tr)
}
export function getStatic(id) {
  id = Number(id)
  if (cache.has(id)) return cache.get(id)
  const hi = id >= HI ? 32 : 0
  const x = id >= HI ? id - HI : id
  const k = Math.floor(x / 64)
  const rem = x % 64
  const gi = (rem >> 1) + hi
  const j = rem & 1
  const L = ALL_LEAGUES[gi]
  if (!L || j >= L.perRound) return null
  const teams = L.pairs ? L.pairs[(k + j * 3) % L.pairs.length] : roundTeams(L, k) // 预测类：固定的「是 / 否」两项
  const rand = rng(id * 7919 + 13)
  const mdl = modelOf(L.sportId)
  const s = 0.32 + rand() * 0.36 // 主队实力占比
  const m = {
    id,
    gi,
    k,
    sportId: L.sportId,
    section: L.section,
    league: L.name,
    leagueColor: L.color,
    home: L.pairs ? teams[0] : teams[j * 2],
    away: L.pairs ? teams[1] : teams[j * 2 + 1],
    startTime: k * GAP + L.offset,
    model: mdl,
    strength: s,
    hot: rand() < 0.3,
  }
  rand() // Preserve the original seeded sequence after removing the random market count.
  if (mdl.kind === 'football') {
    const total = mdl.xg[0] + rand() * mdl.xg[1]
    m.xg = [total * s, total * (1 - s)]
    const goals = []
    for (const side of [0, 1]) {
      const n = poissonSample(rand, m.xg[side])
      for (let g = 0; g < n; g++) goals.push({ min: 1 + Math.floor(rand() * 90), side })
    }
    m.goals = goals.sort((a, b) => a.min - b.min)
    if (mdl.corners) {
      // 角球 / 罚牌：独立随机流，不影响进球；强队角球多，弱队吃牌多
      const r2 = rng(id * 104729 + 71)
      const ct = 8.5 + r2() * 3
      const cs = 0.3 + s * 0.4
      m.cx = [ct * cs, ct * (1 - cs)]
      const kt = 3.4 + r2() * 1.6
      const ks = 0.62 - s * 0.24
      m.kx = [kt * ks, kt * (1 - ks)]
      const gen = (lam, extra) => {
        const out = []
        for (const side of [0, 1]) {
          const n = poissonSample(r2, lam[side], 40)
          for (let i = 0; i < n; i++) out.push({ min: 1 + Math.floor(r2() * 90), side, ...extra() })
        }
        return out.sort((a, b) => a.min - b.min)
      }
      m.corners = gen(m.cx, () => ({}))
      m.cards = gen(m.kx, () => ({ red: r2() < 0.06 }))
    }
    m.duration = (mdl.parts || 2) * mdl.half + ((mdl.parts || 2) - 1) * mdl.ht
  } else if (mdl.kind === 'basket') {
    const n = mdl.q * mdl.qGame
    const rate = [mdl.ppm * (0.85 + s * 0.3), mdl.ppm * (0.85 + (1 - s) * 0.3)]
    m.rate = rate
    if (mdl.gen) {
      // 分段得分：每分钟以 ev 概率发生得分事件，分值按项目分布（达阵 7 / 射门 3；橄榄球 7 / 5 / 3）
      const pts = mdl.gen === 'nfl' ? [[7, 0.6], [3, 0.4]] : [[7, 0.45], [5, 0.2], [3, 0.35]]
      const avg = pts.reduce((a, [v, p]) => a + v * p, 0)
      const ev = [mdl.ev * (0.85 + s * 0.3), mdl.ev * (0.85 + (1 - s) * 0.3)]
      m.rate = ev.map((e) => e * avg)
      const draw = () => {
        let u = rand()
        for (const [v, p] of pts) if ((u -= p) < 0) return v
        return pts[0][0]
      }
      m.inc = [0, 1].map((side) => Array.from({ length: n }, () => (rand() < ev[side] ? draw() : 0)))
    } else m.inc = [0, 1].map((side) => Array.from({ length: n }, () => Math.max(0, Math.round(rate[side] + (rand() - 0.5) * (mdl.noise ?? 4)))))
    const tot = m.inc.map((a) => a.reduce((x, y) => x + y, 0))
    if (tot[0] === tot[1] && !mdl.draw) m.inc[s >= 0.5 ? 0 : 1][n - 1] += mdl.tieAdd ?? 1
    m.cum = m.inc.map((a) => a.reduce((acc, v) => (acc.push(acc[acc.length - 1] + v), acc), [0]))
    m.duration = mdl.q * mdl.qReal + (mdl.q - 1) * mdl.br
  } else if (mdl.kind === 'tennis') {
    const g = 0.4 + s * 0.2
    m.gameP = g
    const sets = []
    const won = [0, 0]
    while (won[0] < 2 && won[1] < 2) {
      const gs = []
      const c = [0, 0]
      while (true) {
        const w = rand() < g ? 0 : 1
        c[w]++
        gs.push(w)
        if ((c[w] >= 6 && c[w] - c[1 - w] >= 2) || c[w] === 7) break
      }
      won[c[0] > c[1] ? 0 : 1]++
      sets.push(gs)
    }
    m.sets = sets
    m.duration = sets.reduce((a, gs) => a + gs.length, 0) * mdl.game + (sets.length - 1) * mdl.setBreak
  } else if (mdl.kind === 'fight') {
    // 每回合有 fin 概率被终结；打满则判定（拳击小概率判平）
    const p = 0.5 + (s - 0.5) * 1.2
    m.winP = p
    let end = null
    for (let r = 1; r <= mdl.rounds && !end; r++) if (rand() < mdl.fin) end = { round: r, frac: 0.05 + rand() * 0.95, winner: rand() < p ? 0 : 1, method: 'KO/TKO' }
    if (!end) end = { round: mdl.rounds, frac: 1, winner: mdl.draw && rand() < mdl.draw ? -1 : rand() < p ? 0 : 1, method: 'Decision' }
    if (end.method === 'KO/TKO' && mdl.rounds === 3 && rand() < 0.4) end.method = 'Submission' // 综合格斗部分为降服
    m.end = end
    m.total = end.round - 1 + end.frac
    m.duration = (end.round - 1) * (mdl.round + mdl.br) + end.frac * mdl.round
  } else if (mdl.kind === 'race') {
    // 发车位由实力决定，之后每圈名次随机游走；终点名次不重复
    const grid = (x) => clamp(Math.round(1 + (1 - x) * mdl.field * 0.55 + rand() * mdl.field * 0.25), 1, mdl.field)
    const g = [grid(s), grid(1 - s)]
    if (g[0] === g[1]) g[1] = g[1] < mdl.field ? g[1] + 1 : g[1] - 1
    m.grid = g
    const step = mdl.sd / Math.sqrt(mdl.laps)
    m.walk = [0, 1].map(() => {
      const w = [0]
      for (let i = 0; i < mdl.laps; i++) w.push(w[i] + step * gauss(rand))
      return w
    })
    m.duration = mdl.laps * mdl.lap
  } else if (mdl.kind === 'binary') {
    // 结果按初始概率抽取；概率走势为对数几率上的布朗桥，收盘时趋向结果
    const yes = rand() < s
    m.yes = yes
    const N = 24
    const b = [0]
    for (let i = 0; i < N; i++) b.push(b[i] + gauss(rand) / Math.sqrt(N))
    const L0 = Math.log(s / (1 - s))
    m.path = b.map((x, i) => {
      const tau = i / N
      return L0 + tau * ((yes ? 3.5 : -3.5) - L0) + 1.1 * (x - tau * b[N])
    })
    m.duration = mdl.dur
  } else if (mdl.kind === 'golf') {
    // 每洞杆数 = 标准杆 + 偏差（-1 / 0 / +1 为主），实力强者平均杆数更低
    const mean = [0.05 - (s - 0.5) * 0.25, 0.05 - (0.5 - s) * 0.25]
    m.gmean = mean
    m.holes = GOLF_PARS.map((par) => [0, 1].map((side) => par + Math.round(mean[side] + (rand() - 0.5) * 2.6)))
    m.duration = GOLF_PARS.length * mdl.hole
  } else if (mdl.kind === 'innings' && mdl.game === 'baseball') {
    // 每半局得分：一定概率得分，得分时 1 + 泊松(0.6)；客队打上半局（side 1），主队打下半局（side 0）
    const lam = [mdl.lam * (0.8 + s * 0.4), mdl.lam * (0.8 + (1 - s) * 0.4)]
    m.lam = lam
    const halves = []
    const sc = [0, 0]
    for (let n = 1; ; n++) {
      for (const side of [1, 0]) {
        if (side === 0 && n >= mdl.inn && sc[0] > sc[1]) break // 主队领先，第 9 局下半不再进行
        const r = rand() < lam[side] / 1.6 ? 1 + poissonSample(rand, 0.6) : 0
        halves.push({ inn: n, side, r })
        sc[side] += r
      }
      if (n >= mdl.inn && sc[0] !== sc[1]) break
      if (n >= 15) {
        const last = halves[halves.length - 1]
        last.r++
        sc[last.side]++
        break
      }
    }
    m.halves = halves
    m.duration = halves.length * mdl.half
  } else if (mdl.kind === 'innings') {
    // 板球 T20：先攻方打满 20 轮或 10 个出局；后攻方超过目标即结束
    const rpo = [mdl.rpo * (0.88 + s * 0.24), mdl.rpo * (0.88 + (1 - s) * 0.24)]
    m.rpo = rpo
    const first = rand() < 0.5 ? 0 : 1
    m.first = first
    m.inns = []
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? first : 1 - first
      const overs = []
      let runs = 0
      let w = 0
      for (let o = 0; o < mdl.overs; o++) {
        const r = Math.max(0, Math.round(rpo[side] + (rand() - 0.5) * 2 * mdl.sdo * 1.7))
        const wk = rand() < 0.25 ? (rand() < 0.25 ? 2 : 1) : 0 // 每轮约 0.31 个出局
        runs += r
        w = Math.min(10, w + wk)
        overs.push({ r, w })
        if (w >= 10) break
        if (i === 1 && runs > m.inns[0].runs) break
      }
      if (i === 1 && runs === m.inns[0].runs) {
        overs[overs.length - 1].r++ // 平局（超级投球局）简化为后攻方多得 1 分
        runs++
      }
      m.inns.push({ side, overs, runs })
    }
    m.duration = (m.inns[0].overs.length + m.inns[1].overs.length) * mdl.over + mdl.br
  } else if (mdl.kind === 'rally') {
    const p = 0.5 + (s - 0.5) * 0.12 * (mdl.edge || 1) // 每分胜率
    m.pointP = p
    const games = []
    const won = [0, 0]
    const need = mdl.need || 3
    while (won[0] < need && won[1] < need) {
      const target = won[0] + won[1] === 2 * need - 2 ? mdl.last : mdl.to
      const pts = []
      const c = [0, 0]
      while (!((c[0] >= target || c[1] >= target) && Math.abs(c[0] - c[1]) >= 2) && !(mdl.cap && Math.max(c[0], c[1]) >= mdl.cap)) {
        const w = rand() < p ? 0 : 1
        c[w]++
        pts.push(w)
      }
      won[c[0] > c[1] ? 0 : 1]++
      games.push(pts)
    }
    m.games = games
    m.duration = games.reduce((a, g) => a + g.length, 0) * mdl.pt + (games.length - 1) * mdl.br
  } else {
    const p = 0.3 + s * 0.4 + (rand() - 0.5) * 0.1
    m.mapP = clamp(p, 0.2, 0.8)
    m.bo = L.bo
    m.mapWord = L.mapWord
    const need = Math.ceil(L.bo / 2)
    const maps = []
    const w = [0, 0]
    while (w[0] < need && w[1] < need) {
      const winner = rand() < m.mapP ? 0 : 1
      w[winner]++
      maps.push({ winner, kills: 18 + Math.floor(rand() * 24), fb: rand() < 0.6 ? winner : 1 - winner })
    }
    m.maps = maps
    m.duration = maps.length * mdl.mapReal + (maps.length - 1) * mdl.gap
  }
  m.endTime = m.startTime + m.duration * 1000
  if (cache.size > 3000) cache.delete(cache.keys().next().value)
  cache.set(id, m)
  return m
}

// ---------- 比赛进程 ----------
export function stateAt(m, now) {
  const e = (now - m.startTime) / 1000
  const mdl = m.model
  const st = { status: e < 0 ? 'pre' : e >= m.duration ? 'finished' : 'live', e }
  const E = clamp(e, 0, m.duration)
  if (mdl.kind === 'football') {
    const n = mdl.parts || 2
    const seg = 90 / n
    const pi = Math.min(n - 1, Math.floor(E / (mdl.half + mdl.ht)))
    const within = E - pi * (mdl.half + mdl.ht)
    const names = n === 2 ? ['1st Half', '2nd Half'] : ['Period 1', 'Period 2', 'Period 3']
    let g
    if (within > mdl.half && pi < n - 1) {
      g = (pi + 1) * seg
      st.period = n === 2 ? 'Half-time' : 'Intermission'
      st.paused = true
    } else {
      g = pi * seg + (Math.min(within, mdl.half) / mdl.half) * seg
      st.period = names[pi]
    }
    if (st.status === 'finished') g = 90
    st.g = g
    st.clock = Math.round((g * 60 * (mdl.mins || 90)) / 90)
    st.score = [0, 0]
    st.halfScore = [0, 0]
    for (const x of m.goals) {
      if (x.min <= g) st.score[x.side]++
      if (x.min <= Math.min(g, 45)) st.halfScore[x.side]++
    }
    st.halfDone = g >= 45
    st.events = m.goals.filter((x) => x.min <= g)
    if (m.corners) {
      const cnt = (list, to) => [0, 1].map((side) => list.filter((x) => x.side === side && x.min <= to).length)
      st.corners = cnt(m.corners, g)
      st.cornersHalf = cnt(m.corners, Math.min(g, 45))
      st.cards = cnt(m.cards, g)
      st.reds = [0, 1].map((side) => m.cards.filter((x) => x.side === side && x.red && x.min <= g).length)
      st.cardEvents = m.cards.filter((x) => x.min <= g)
    }
    if (mdl.mins) st.events = st.events.map((x) => ({ ...x, min: Math.max(1, Math.ceil((x.min * mdl.mins) / 90)) }))
    if (n !== 2) {
      // 冰球三节制：没有半场比分，改记每节比分
      st.halfScore = null
      st.partScores = Array.from({ length: n }, (_, i) => [0, 1].map((side) => m.goals.filter((x) => x.side === side && x.min > i * seg && x.min <= Math.min(g, (i + 1) * seg)).length))
      st.partsShown = Math.min(n, Math.floor(g / seg - 1e-9) + 1)
    }
  } else if (mdl.kind === 'basket') {
    const unit = mdl.qReal + mdl.br
    const qi = Math.min(mdl.q - 1, Math.floor(E / unit))
    const within = E - qi * unit
    let g
    if (within > mdl.qReal) {
      g = (qi + 1) * mdl.qGame
      st.period = mdl.halves ? 'Half-time' : `End of Q${qi + 1}`
      st.paused = true
    } else {
      g = qi * mdl.qGame + (within / mdl.qReal) * mdl.qGame
      st.period = mdl.halves ? ['1st Half', '2nd Half'][qi] : `Q${qi + 1}`
    }
    if (st.status === 'finished') g = mdl.q * mdl.qGame
    st.g = g
    st.clock = mdl.halves ? Math.round(g * 60) : Math.max(0, Math.round(((qi + 1) * mdl.qGame - g) * 60))
    const i = Math.min(Math.floor(g), m.inc[0].length - 1)
    const f = g - i
    st.score = [0, 1].map((s) => (g >= m.inc[0].length ? m.cum[s][m.inc[s].length] : m.cum[s][i] + (mdl.gen ? 0 : Math.floor(m.inc[s][i] * f))))
    st.remaining = mdl.q * mdl.qGame - g
  } else if (mdl.kind === 'tennis') {
    let t = 0
    let played = 0
    const setsWon = [0, 0]
    let cur = [0, 0]
    let setNo = 1
    outer: for (let si = 0; si < m.sets.length; si++) {
      cur = [0, 0]
      setNo = si + 1
      for (const w of m.sets[si]) {
        t += mdl.game
        if (t > E) break outer
        cur[w]++
        played++
      }
      setsWon[cur[0] > cur[1] ? 0 : 1]++
      if (si < m.sets.length - 1) {
        t += mdl.setBreak
        cur = [0, 0]
        setNo = si + 2
        if (t > E) break
      }
    }
    st.score = setsWon
    st.games = cur
    st.played = played
    st.gameDiff = 0
    let n = 0
    for (const gs of m.sets) for (const w of gs) if (n++ < played) st.gameDiff += w === 0 ? 1 : -1
    st.period = `Set ${setNo}`
    st.clockText = `${cur[0]}-${cur[1]}`
  } else if (mdl.kind === 'fight') {
    const unit = mdl.round + mdl.br
    const ri = Math.min(mdl.rounds - 1, Math.floor(E / unit))
    const within = E - ri * unit
    st.t = st.status === 'finished' ? m.total : ri + Math.min(1, within / mdl.round) // 已进行的回合数（含小数）
    if (st.status === 'finished') st.score = m.end.winner === 0 ? [1, 0] : m.end.winner === 1 ? [0, 1] : [0, 0]
    else if (within > mdl.round) {
      st.period = `End of Round ${ri + 1}`
      st.paused = true
    } else {
      st.period = `Round ${ri + 1}`
      st.clock = Math.round((1 - within / mdl.round) * mdl.mins * 60)
    }
  } else if (mdl.kind === 'race') {
    const k = st.status === 'finished' ? mdl.laps : Math.min(mdl.laps - 1, Math.floor(E / mdl.lap))
    st.k = k
    st.raw = [0, 1].map((side) => m.grid[side] + m.walk[side][k])
    st.score = st.raw.map((x) => clamp(Math.round(x), 1, mdl.field))
    if (st.score[0] === st.score[1]) st.score[st.raw[0] <= st.raw[1] ? 1 : 0] += st.score[0] < mdl.field ? 1 : -1
    if (st.status !== 'finished') st.period = mdl.km ? 'Stage in Progress' : 'Race in Progress'
  } else if (mdl.kind === 'binary') {
    const N = m.path.length - 1
    const x = (E / m.duration) * N
    const i = Math.min(N - 1, Math.floor(x))
    st.logit = m.path[i] + (m.path[i + 1] - m.path[i]) * (x - i)
    if (st.status === 'finished') st.score = m.yes ? [1, 0] : [0, 1]
    else st.period = 'Market Open'
  } else if (mdl.kind === 'golf') {
    const k = st.status === 'finished' ? m.holes.length : Math.min(m.holes.length - 1, Math.floor(E / mdl.hole))
    st.score = [0, 1].map((side) => m.holes.slice(0, k).reduce((a, h) => a + h[side], 0))
    st.holesDone = k
    if (st.status !== 'finished') st.period = `Hole ${k + 1}`
  } else if (mdl.kind === 'innings' && mdl.game === 'baseball') {
    const k = st.status === 'finished' ? m.halves.length : Math.min(m.halves.length - 1, Math.floor(E / mdl.half))
    const done = m.halves.slice(0, k)
    st.score = [0, 0]
    const doneN = [0, 0]
    for (const h of done) {
      st.score[h.side] += h.r
      doneN[h.side]++
    }
    st.doneN = doneN
    st.halvesDone = k
    if (st.status !== 'finished') {
      const cur = m.halves[k]
      st.period = `${cur.side === 1 ? 'Top' : 'Bottom'} ${cur.inn}`
    }
  } else if (mdl.kind === 'innings') {
    const n1 = m.inns[0].overs.length
    const t1 = n1 * mdl.over
    st.score = [0, 0]
    st.wk = [0, 0]
    st.oversDone = [0, 0]
    const take = (inn, k) => {
      const os = inn.overs.slice(0, k)
      st.score[inn.side] = os.reduce((a, o) => a + o.r, 0)
      st.wk[inn.side] = os.length ? os[os.length - 1].w : 0
      st.oversDone[inn.side] = k
    }
    if (st.status === 'finished') {
      take(m.inns[0], n1)
      take(m.inns[1], m.inns[1].overs.length)
    } else if (E < t1) {
      take(m.inns[0], Math.floor(E / mdl.over))
      st.innNo = 0
      st.period = '1st Innings'
    } else if (E < t1 + mdl.br) {
      take(m.inns[0], n1)
      st.innNo = 1
      st.period = 'Innings Break'
      st.paused = true
    } else {
      take(m.inns[0], n1)
      take(m.inns[1], Math.min(m.inns[1].overs.length, Math.floor((E - t1 - mdl.br) / mdl.over)))
      st.innNo = 1
      st.period = '2nd Innings'
    }
    st.firstDone = E >= t1
  } else if (mdl.kind === 'rally') {
    let t = 0
    let played = 0
    const won = [0, 0]
    const tot = [0, 0]
    let cur = [0, 0]
    let no = 1
    outer: for (let gi = 0; gi < m.games.length; gi++) {
      cur = [0, 0]
      no = gi + 1
      for (const w of m.games[gi]) {
        t += mdl.pt
        if (t > E) break outer
        cur[w]++
        tot[w]++
        played++
      }
      won[cur[0] > cur[1] ? 0 : 1]++
      if (gi < m.games.length - 1) {
        t += mdl.br
        cur = [0, 0]
        no = gi + 2
        if (t > E) break
      }
    }
    st.score = won
    st.points = cur
    st.pointTot = tot
    st.played = played
    st.period = `${mdl.word} ${no}`
    st.clockText = `${cur[0]}-${cur[1]}`
  } else {
    const unit = mdl.mapReal + mdl.gap
    const mi = Math.min(m.maps.length - 1, Math.floor(E / unit))
    const within = E - mi * unit
    const between = within >= mdl.mapReal
    const done = st.status === 'finished' ? m.maps.length : mi + (between ? 1 : 0)
    st.score = [0, 0]
    for (let i = 0; i < done; i++) st.score[m.maps[i].winner]++
    st.mapsDone = done
    st.mapNo = Math.min(done + 1, m.maps.length)
    const frac = between ? 1 : within / mdl.mapReal
    st.mapFrac = done > mi ? 1 : frac
    st.period = m.mapWord.replace('{n}', between && st.status !== 'finished' ? mi + 2 : mi + 1)
    st.clock = between ? 0 : Math.round(frac * 1800)
    st.paused = between
    const m1 = m.maps[0]
    st.map1Done = done >= 1
    st.map1Kills = st.map1Done ? m1.kills : Math.floor(m1.kills * (mi === 0 ? frac : 0))
    st.fbDone = st.map1Done || (mi === 0 && frac > 0.15)
  }
  if (st.status === 'pre') {
    st.score = st.score && st.status === 'pre' ? null : st.score
  }
  return st
}

// ---------- 定价 ----------
const MARGIN = 0.94
function ahOdds(dist, toV) {
  // dist: [{v, p}] → 赢/赢半/走/输半/输 概率 → 公平赔率（含抽水）
  const P = { win: 0, half_win: 0, push: 0, half_lose: 0, lose: 0 }
  for (const { x, p } of dist) P[ahResult(toV(x))] += p
  const good = P.win + P.half_win / 2
  const bad = P.lose + P.half_lose / 2
  if (good < 0.015 || bad < 0.015) return null
  return 1 + (bad / good) * MARGIN
}
const simpleOdds = (p, m = 1.06) => (p < 0.012 || p > 0.985 ? null : 1 / (p * m))

function footballCtx(m, st) {
  const g = st.status === 'pre' ? 0 : st.g
  const rem = (90 - g) / 90
  const cur = st.score || [0, 0]
  const G = m.xg[0] + m.xg[1] > 7 ? 16 : 10 // 高比分项目（地板球）加大网格
  const ph = poissonPmf(m.xg[0] * rem, G)
  const pa = poissonPmf(m.xg[1] * rem, G)
  const cells = []
  for (let i = 0; i <= G; i++) for (let j = 0; j <= G; j++) cells.push({ h: cur[0] + i, a: cur[1] + j, p: ph[i] * pa[j] })
  let half = null
  if (g < 45 && (m.model.parts || 2) === 2) {
    const r1 = (45 - g) / 90
    const hs = st.halfScore || [0, 0]
    const q1 = poissonPmf(m.xg[0] * r1)
    const q2 = poissonPmf(m.xg[1] * r1)
    half = []
    for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) half.push({ h: hs[0] + i, a: hs[1] + j, p: q1[i] * q2[j] })
  }
  return { cells, half, cur, expDiff: cur[0] - cur[1] + (m.xg[0] - m.xg[1]) * rem, expTot: cur[0] + cur[1] + (m.xg[0] + m.xg[1]) * rem }
}

// 角球 / 罚牌：剩余时间按泊松分布；half=true 为上半场
function countCells(m, st, which, half) {
  const g = st.status === 'pre' ? 0 : st.g
  const to = half ? 45 : 90
  if (g >= to) return null
  const r = (to - g) / 90
  const lam = which === 'k' ? m.kx : m.cx
  const cur = (which === 'k' ? st.cards : half ? st.cornersHalf : st.corners) || [0, 0]
  const n = which === 'k' ? 14 : 26
  const ph = poissonPmf(lam[0] * r, n)
  const pa = poissonPmf(lam[1] * r, n)
  const cells = []
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) cells.push({ x: { h: cur[0] + i, a: cur[1] + j }, p: ph[i] * pa[j] })
  return cells
}
// 选出「大于该线」概率最接近 50% 的 x.5 线
function bestHalfLine(cells, f) {
  const lo = Math.floor(Math.min(...cells.filter((c) => c.p > 1e-4).map((c) => f(c.x)))) - 1
  let best = lo + 0.5
  let bd = 1
  for (let l = lo + 0.5; l < lo + 40; l++) {
    const p = cells.reduce((a, c) => a + (f(c.x) > l ? c.p : 0), 0)
    if (Math.abs(p - 0.5) < bd) (bd = Math.abs(p - 0.5)), (best = l)
    if (p < 0.05) break
  }
  return best
}
const CNT_MK = { chcp: ['c', false], cou: ['c', false], cou1h: ['c', true], khcp: ['k', false], kou: ['k', false] }

// 足球附加玩法
const res3 = (h, a) => (h > a ? 'home' : h < a ? 'away' : 'draw')
const DC = { '1X': ['home', 'draw'], 12: ['home', 'away'], X2: ['draw', 'away'] }
const tgBand = (n) => (n <= 1 ? '0-1' : n <= 3 ? '2-3' : n <= 6 ? '4-6' : '7+')
// 半全场联合分布：上半场未完时 = 半场比分分布 × 下半场进球；已过半场则半场结果固定
function htftTable(m, st, c) {
  const out = {}
  const add = (k, p) => (out[k] = (out[k] || 0) + p)
  if (c.half) {
    const q1 = poissonPmf(m.xg[0] * 0.5)
    const q2 = poissonPmf(m.xg[1] * 0.5)
    for (const x of c.half) for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) add(`${res3(x.h, x.a)}/${res3(x.h + i, x.a + j)}`, x.p * q1[i] * q2[j])
  } else {
    const hs = st.halfScore || [0, 0]
    for (const x of c.cells) add(`${res3(hs[0], hs[1])}/${res3(x.h, x.a)}`, x.p)
  }
  return out
}

function normalCtx(m, st) {
  // 篮球 / 网球：正态近似
  if (m.model.kind === 'basket') {
    const R = st.status === 'pre' ? m.model.q * m.model.qGame : st.remaining
    const cur = st.score || [0, 0]
    return {
      mu: cur[0] - cur[1] + (m.rate[0] - m.rate[1]) * R,
      tot: cur[0] + cur[1] + (m.rate[0] + m.rate[1]) * R,
      sd: Math.max(0.01, (m.model.sdK ?? 2) * Math.sqrt(R)),
      ...(m.model.gen ? { tot: cur[0] + cur[1] + (m.rate[0] + m.rate[1]) * R - Math.min(1.5, R / 30) } : {}), // 分段得分右偏，按中位数开线
      totSd: Math.max(0.01, (m.model.sdK ?? 2) * Math.sqrt(R)),
      cur,
    }
  }
  if (m.model.kind === 'race') {
    // 正值 = 主队（第一位车手）领先，即客方名次数字更大
    const mdl = m.model
    const k = st.k || 0
    const raw = st.raw || m.grid
    const sd = Math.max(0.01, mdl.sd * Math.sqrt((2 * (mdl.laps - k)) / mdl.laps) + 0.3)
    return { mu: raw[1] - raw[0], tot: raw[0] + raw[1], sd, totSd: sd }
  }
  if (m.model.kind === 'golf') {
    // 正值 = 主队（第一位选手）领先，即客方杆数更多
    const cur = st.score || [0, 0]
    const k = st.holesDone || 0
    const rem = GOLF_PARS.length - k
    const parLeft = GOLF_PARS.slice(k).reduce((a, b) => a + b, 0)
    const [g0, g1] = m.gmean.map(golfMoments)
    const sd = Math.max(0.01, Math.sqrt((g0.v + g1.v) * rem))
    return { mu: cur[1] - cur[0] + (g1.mean - g0.mean) * rem, tot: cur[0] + cur[1] + 2 * parLeft + (g0.mean + g1.mean) * rem, sd, totSd: sd }
  }
  if (m.model.kind === 'innings' && m.model.game === 'baseball') {
    const mdl = m.model
    const cur = st.score || [0, 0]
    const dn = st.doneN || [0, 0]
    const rem = [Math.max(0, mdl.inn - dn[0]), Math.max(0, mdl.inn - dn[1])]
    const v = 0.74 / 0.5 // 每半局得分方差 / 均值
    return {
      mu: cur[0] - cur[1] + m.lam[0] * rem[0] - m.lam[1] * rem[1],
      // 得分分布右偏，盘口按中位数（略低于均值）开
      tot: cur[0] + cur[1] + m.lam[0] * rem[0] + m.lam[1] * rem[1] - (rem[0] + rem[1] > 4 ? 0.35 : 0),
      sd: Math.max(0.01, Math.sqrt(v * (m.lam[0] * rem[0] + m.lam[1] * rem[1]))),
      totSd: Math.max(0.01, Math.sqrt(v * (m.lam[0] * rem[0] + m.lam[1] * rem[1]))),
    }
  }
  if (m.model.kind === 'innings') {
    const mdl = m.model
    const cur = st.score || [0, 0]
    const od = st.oversDone || [0, 0]
    const wk = st.wk || [0, 0]
    // 剩余轮数按出局数折算（出局越多，剩余得分越少）
    const done = (side) => st.status === 'finished' || (st.firstDone && side === m.first)
    // 剩余可打轮数：受剩余出局数限制（每轮约 0.31 个出局）
    const leftOv = (side) => (done(side) ? 0 : Math.min(Math.max(0, mdl.overs - od[side]), ((10 - wk[side]) / 0.31) * 0.85))
    const fs = m.first
    const cs = 1 - fs
    const sdOf = (side) => mdl.sdo * Math.sqrt(leftOv(side)) * 1.15
    const expF = cur[fs] + m.rpo[fs] * leftOv(fs)
    // 追分方超过目标即结束：期望得分按 min(X, 目标 + 3) 截断
    const rawC = cur[cs] + m.rpo[cs] * leftOv(cs)
    const sdC = Math.max(0.01, Math.hypot(sdOf(cs), sdOf(fs)) / mdl.csd)
    const over = mdl.ov // 追分截断点相对目标的偏移（按赛制校准：T20 多出局、T10 少出局）
    const z = (rawC - (expF + over)) / sdC
    const expC = done(cs) ? cur[cs] : rawC - sdC * (z * Phi(z) + Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI))
    const fin = [0, 0]
    fin[fs] = expF
    fin[cs] = expC
    const sd = Math.max(0.01, Math.hypot(sdOf(0), sdOf(1)))
    return { mu: fin[0] - fin[1], tot: fin[0] + fin[1], sd, totSd: sd * 0.8, rawMu: fs === 0 ? expF - rawC : rawC - expF } // 独赢不受截断影响
  }
  if (m.model.kind === 'rally') {
    const N = m.model.avg
    const done = st.score ? st.score[0] + st.score[1] : 0
    const expGames = rallyDist(m, st).reduce((a, x) => a + x.p * (x.h + x.a), 0)
    const cur = st.points || [0, 0]
    const remG = Math.max(0, expGames - done)
    const Er = st.status === 'finished' ? 0 : Math.max(1, remG * N - (cur[0] + cur[1]))
    const tot = st.pointTot || [0, 0]
    return {
      mu: tot[0] - tot[1] + (2 * m.pointP - 1) * Er,
      tot: (st.played || 0) + Er,
      sd: Math.max(0.01, Math.sqrt(Er)),
      totSd: Math.max(0.01, Math.sqrt(Er) + 0.45 * N * Math.sqrt(remG)),
    }
  }
  const x = st.score ? st.score[0] + st.score[1] : 0
  const played = st.played || 0
  const setsLeft = x === 0 ? 2.4 : x === 1 ? 1.45 : 1
  const Er = st.status === 'finished' ? 0 : Math.max(0.5, setsLeft * 9.6 - (st.games ? st.games[0] + st.games[1] : 0))
  return { mu: (st.gameDiff || 0) + (2 * m.gameP - 1) * Er, tot: played + Er, sd: Math.max(0.01, Math.sqrt(Er)), totSd: Math.max(0.01, 1.2 * Math.sqrt(Er)) }
}

function tennisWinP(m, st) {
  const ps = Phi((m.gameP - 0.5) / 0.08)
  const [x, y] = st.score || [0, 0]
  const lead = st.games ? st.games[0] - st.games[1] : 0
  const pc = clamp(ps + 0.1 * lead, 0.03, 0.97)
  const f = (a, b, first) => {
    if (a === 2) return 1
    if (b === 2) return 0
    const p = first ? pc : ps
    return p * f(a + 1, b, false) + (1 - p) * f(a, b + 1, false)
  }
  return f(x, y, true)
}

// 网球最终盘分分布（三盘两胜）：当前盘按局数领先修正胜率，其余盘用基础胜盘率
function tennisSetDist(m, st) {
  const ps = Phi((m.gameP - 0.5) / 0.08)
  const [x, y] = st.score || [0, 0]
  const lead = st.games ? st.games[0] - st.games[1] : 0
  const pc = clamp(ps + 0.1 * lead, 0.03, 0.97)
  const out = []
  const f = (a, b, p, first) => {
    if (a === 2 || b === 2) return out.push({ h: a, a: b, p })
    const q = first ? pc : ps
    f(a + 1, b, p * q, false)
    f(a, b + 1, p * (1 - q), false)
  }
  f(x, y, 1, true)
  return out
}

// 排球 / 乒乓球：单局胜率与最终局分分布（五局三胜）
function rallyGameP(p, n) {
  return Phi(((2 * p - 1) * Math.sqrt(n)) / (2 * Math.sqrt(p * (1 - p))))
}
function rallyDist(m, st) {
  const p = m.pointP
  const N = m.model.avg
  const g = N === 1 ? p : rallyGameP(p, N) // 台球一局即一分
  const [x, y] = st.score || [0, 0]
  const cur = st.points || [0, 0]
  const left = Math.max(2, N - cur[0] - cur[1])
  const pc = N === 1 ? p : clamp(Phi(((2 * p - 1) * left + (cur[0] - cur[1])) / Math.sqrt(left)), 0.02, 0.98)
  const out = []
  const f = (a, b, pr, first) => {
    const need = m.model.need || 3
    if (a === need || b === need) return out.push({ h: a, a: b, p: pr })
    const q = first ? pc : g
    f(a + 1, b, pr * q, false)
    f(a, b + 1, pr * (1 - q), false)
  }
  f(x, y, 1, true)
  return out
}

function seriesDist(p, need, a, b) {
  // 系列赛最终比分分布
  const out = new Map()
  const go = (x, y, pr) => {
    if (x === need || y === need) return out.set(`${x}-${y}`, (out.get(`${x}-${y}`) || 0) + pr)
    go(x + 1, y, pr * p)
    go(x, y + 1, pr * (1 - p))
  }
  go(a, b, 1)
  return [...out].map(([k, pr]) => {
    const [x, y] = k.split('-').map(Number)
    return { h: x, a: y, p: pr }
  })
}

const SIDE_NAMES = { home: 'home', away: 'away', draw: 'draw', over: 'over', under: 'under', odd: 'odd', even: 'even', yes: 'yes', no: 'no' }

// 计算单个选项赔率（null = 暂不可投）
// 亚洲让球滚球只计投注后的进球：选项 ID 携带下注时比分（param = 让球@主-客）
function parseParam(param) {
  const [Ls, bs] = String(param).split('@')
  return { L: Number(Ls), base: bs ? bs.split('-').map(Number) : [0, 0] }
}
const sideDiff = (side, h, a) => (side === 'home' ? h - a : a - h)

// Share one outcome predicate between pricing and settlement.
const extraFootball = new Set(['cs', 'highcs', 'anti', 'homeExact', 'awayExact', 'threeWay', 'winBoth'])
export function footballOutcome(mk, param, side, h, a) {
  if (mk === 'homeExact' || mk === 'awayExact') {
    const n = mk === 'homeExact' ? h : a
    return side === '3+' ? n >= 3 : n === Number(side)
  }
  if (mk === 'threeWay') return res3(h + Number(param), a) === side
  if (mk === 'winBoth') return side === `${res3(h, a)}/${h && a ? 'yes' : 'no'}`
  if (param === 'other') return h > 4 || a > 4
  const exact = param === `${h}-${a}`
  return mk === 'anti' ? !exact : exact
}

function priceOne(m, st, ctx, mk, param, side) {
  const kind = m.model.kind
  if (st.status === 'finished') return null
  const { L, base } = parseParam(param)
  if (kind === 'football' && CNT_MK[mk]) {
    if (!m.corners) return null
    const [which, half] = CNT_MK[mk]
    const key = `cnt_${which}${half ? 'h' : ''}`
    const cells = ctx[key] || (ctx[key] = countCells(m, st, which, half))
    if (!cells) return null
    if (mk.endsWith('hcp')) return ahOdds(cells, (x) => sideDiff(side, x.h, x.a) + L)
    return ahOdds(cells, (x) => (side === 'over' ? 1 : -1) * (x.h + x.a - L))
  }
  if (kind === 'football') {
    const c = ctx.fb || (ctx.fb = footballCtx(m, st))
    const sign = side === 'over' ? 1 : -1
    const cur = (mk === 'hcp1h' ? st.halfScore : st.score) || [0, 0]
    if (!ctx.valuation && (mk === 'hcp' || mk === 'hcp1h') && (cur[0] !== base[0] || cur[1] !== base[1])) return null // 比分已变，此盘口线作废
    const hcpV = (x) => sideDiff(side, x.h - base[0], x.a - base[1]) + L
    if (mk === 'hcp') return ahOdds(c.cells.map((x) => ({ x, p: x.p })), hcpV)
    if (mk === 'ou') return ahOdds(c.cells.map((x) => ({ x, p: x.p })), (x) => sign * (x.h + x.a - L))
    if (mk === 'hcp1h' || mk === 'ou1h') {
      if (!c.half) return null
      return mk === 'hcp1h'
        ? ahOdds(c.half.map((x) => ({ x, p: x.p })), hcpV)
        : ahOdds(c.half.map((x) => ({ x, p: x.p })), (x) => sign * (x.h + x.a - L))
    }
    if (mk === '1x2') {
      const p = c.cells.reduce((a, x) => a + ((side === 'home' ? x.h > x.a : side === 'away' ? x.h < x.a : x.h === x.a) ? x.p : 0), 0)
      return simpleOdds(p)
    }
    if (mk === 'oe') return simpleOdds(c.cells.reduce((a, x) => a + (((x.h + x.a) % 2 === 1) === (side === 'odd') ? x.p : 0), 0), 1.04)
    if (mk === 'btts') return simpleOdds(c.cells.reduce((a, x) => a + ((x.h > 0 && x.a > 0) === (side === 'yes') ? x.p : 0), 0), 1.05)
    const sum = (cells, f) => cells.reduce((a, x) => a + (f(x) ? x.p : 0), 0)
    if (mk === '1x21h') return c.half ? simpleOdds(sum(c.half, (x) => res3(x.h, x.a) === side)) : null
    if (mk === 'dc') return simpleOdds(sum(c.cells, (x) => DC[side].includes(res3(x.h, x.a))), 1.04)
    if (mk === 'dnb') {
      const ph = sum(c.cells, (x) => x.h > x.a)
      const pa = sum(c.cells, (x) => x.h < x.a)
      return simpleOdds((side === 'home' ? ph : pa) / (ph + pa), 1.05)
    }
    if (mk === 'htft') {
      const j = ctx.htft || (ctx.htft = htftTable(m, st, c))
      return simpleOdds(j[side] || 0, 1.15)
    }
    if (mk === 'tth' || mk === 'tta') {
      const f = mk === 'tth' ? (x) => x.h : (x) => x.a
      return ahOdds(c.cells.map((x) => ({ x, p: x.p })), (x) => sign * (f(x) - L))
    }
    if (mk === 'tg') return simpleOdds(sum(c.cells, (x) => tgBand(x.h + x.a) === side), 1.08)
    if (mk === 'ng') {
      if (!ctx.valuation && c.cur[0] + c.cur[1] + 1 !== L) return null // 已有新进球，此盘作废
      const rem = (90 - (st.status === 'pre' ? 0 : st.g)) / 90
      const lh = m.xg[0] * rem
      const la = m.xg[1] * rem
      const p0 = Math.exp(-(lh + la))
      return simpleOdds(side === 'none' ? p0 : ((side === 'home' ? lh : la) / (lh + la)) * (1 - p0))
    }
    if (extraFootball.has(mk)) {
      if (['cs','highcs','anti'].includes(mk) && param !== 'other') {
        ctx.scores ??= new Map(c.cells.map(x => [`${x.h}-${x.a}`, x.p]))
        const p = ctx.scores.get(param) || 0
        if (mk === 'anti') return simpleOdds(1 - p, 1.01)
        return p < 0.00001 ? null : Math.min(351, 0.88 / p)
      }
      return simpleOdds(sum(c.cells, x => footballOutcome(mk, param, side, x.h, x.a)), 1.07)
    }
  } else if (kind === 'fight') {
    const mdl = m.model
    const t = st.t || 0
    const surv = fightSurvive(mdl, t, mdl.rounds) // 打满全场的概率
    if (mk === 'dist') return simpleOdds(side === 'yes' ? surv : 1 - surv, 1.05)
    if (mk === 'ou') {
      const p = fightSurvive(mdl, t, L)
      return simpleOdds(side === 'over' ? p : 1 - p, 1.05)
    }
    const pd = mdl.draw ? surv * mdl.draw : 0
    if (mk === '1x2') return simpleOdds(side === 'home' ? m.winP * (1 - pd) : side === 'away' ? (1 - m.winP) * (1 - pd) : pd)
    if (mk === 'ml') return simpleOdds(side === 'home' ? m.winP : 1 - m.winP, 1.05)
  } else if (kind === 'binary') {
    const p = sigmoid(st.logit ?? m.path[0])
    if (mk === 'ml') return simpleOdds(side === 'home' ? p : 1 - p, 1.05)
  } else if (kind === 'basket' || kind === 'tennis' || kind === 'rally' || kind === 'innings' || kind === 'golf' || kind === 'race') {
    const c = ctx.nm || (ctx.nm = normalCtx(m, st))
    if (mk === 'ml' && kind === 'rally') {
      const p = rallyDist(m, st).reduce((a, x) => a + (x.h > x.a ? x.p : 0), 0)
      return simpleOdds(side === 'home' ? p : 1 - p, 1.05)
    }
    if (mk === '1x2') {
      // 手球：正态近似下的胜 / 平 / 负（比分差落在 ±0.5 内为平）
      const lo = Phi((-0.5 - c.mu) / c.sd)
      const hi = Phi((0.5 - c.mu) / c.sd)
      return simpleOdds(side === 'home' ? 1 - hi : side === 'away' ? lo : hi - lo)
    }
    if (kind === 'rally' && m.model.unit === 'frame' && (mk === 'hcp' || mk === 'ou' || mk === 'oe')) {
      // 台球：局数是小整数，直接用局分分布精确定价
      const dist = rallyDist(m, st).map((x) => ({ x, p: x.p }))
      if (mk === 'hcp') return ahOdds(dist, (x) => sideDiff(side, x.h, x.a) + L)
      if (mk === 'ou') return ahOdds(dist, (x) => (side === 'over' ? 1 : -1) * (x.h + x.a - L))
      return simpleOdds(dist.reduce((a, d) => a + (((d.x.h + d.x.a) % 2 === 1) === (side === 'odd') ? d.p : 0), 0), 1.05)
    }
    if (mk === 'hcpset') return ahOdds(tennisSetDist(m, st).map((x) => ({ x, p: x.p })), (x) => sideDiff(side, x.h, x.a) + L)
    if (mk === 'hcp') return simpleOdds(Phi(((side === 'home' ? c.mu : -c.mu) + L) / c.sd), 1.05)
    if (mk === 'ou') {
      const p = 1 - Phi((L - c.tot) / c.totSd)
      return simpleOdds(side === 'over' ? p : 1 - p, 1.05)
    }
    if (mk === 'oe' && m.model.game === 'baseball') {
      // 棒球没有平局：打平会进入延长局，最终分差多为 1，总分为单数的概率更高
      const pt = Phi((0.5 - c.mu) / c.sd) - Phi((-0.5 - c.mu) / c.sd)
      const pOdd = 0.5 * (1 - pt) + 0.85 * pt
      return c.totSd < 0.8 ? null : simpleOdds(side === 'odd' ? pOdd : 1 - pOdd, 1.04)
    }
    if (mk === 'ml') {
      const p = kind === 'tennis' ? tennisWinP(m, st) : Phi((c.rawMu ?? c.mu) / c.sd)
      return simpleOdds(side === 'home' ? p : 1 - p, 1.05)
    }
    if (mk === 'oe') return c.totSd < 0.8 ? null : 1.93
  } else {
    const need = Math.ceil(m.bo / 2)
    const [a, b] = st.score || [0, 0]
    if (mk === 'ml' || mk === 'hcpmap') {
      const dist = seriesDist(m.mapP, need, a, b)
      if (mk === 'ml') {
        const p = dist.reduce((acc, x) => acc + (x.h > x.a ? x.p : 0), 0)
        return simpleOdds(side === 'home' ? p : 1 - p, 1.05)
      }
      return ahOdds(dist.map((x) => ({ x, p: x.p })), (x) => sideDiff(side, x.h, x.a) + L)
    }
    if (mk === 'map1') return st.map1Done ? null : simpleOdds(side === 'home' ? m.mapP : 1 - m.mapP, 1.05)
    if (mk === 'kills') {
      if (st.map1Done) return null
      const frac = st.mapNo === 1 ? st.mapFrac || 0 : 0
      const E = st.map1Kills + 29.5 * (1 - frac)
      const sd = Math.max(0.3, 7 * Math.sqrt(1 - frac))
      const p = 1 - Phi((L - E) / sd)
      return simpleOdds(side === 'over' ? p : 1 - p, 1.05)
    }
    if (mk === 'first') {
      if (st.fbDone) return null
      const p = 0.5 + (m.mapP - 0.5) * 0.5
      return simpleOdds(side === 'home' ? p : 1 - p, 1.05)
    }
  }
  return null
}

// 报价按 3 秒分桶：同一桶内展示与下单校验的赔率一致
export const PRICE_STEP = 3000
export const bucketOf = (now) => Math.floor(now / PRICE_STEP) * PRICE_STEP

function finalize(raw, selId, now) {
  if (raw == null || !isFinite(raw)) return null
  const noise = 1 + 0.02 * Math.sin(bucketOf(now) / 41000 + hash(selId))
  const o = round2(Math.max(1.01, raw * noise))
  return o < 1.02 ? null : o
}

const q4 = (x) => Math.round(x * 4) / 4

// 当前应展示的盘口（盘口线随比分/时间动态调整）
function marketKeys(m, st, ctx) {
  const kind = m.model.kind
  const keys = [] // [market, name, group, cols, [[param, side]...] per line]
  if (kind === 'football') {
    const c = ctx.fb || (ctx.fb = footballCtx(m, st))
    const b = `@${c.cur[0]}-${c.cur[1]}`
    const hm = -q4(c.expDiff - (c.cur[0] - c.cur[1]))
    const om = q4(c.expTot - 0.25) + 0.25
    keys.push(['hcp', 'Handicap', 'hcp', 2, [hm, hm - 0.25, hm + 0.25, hm - 0.5].map((l) => [[l + b, 'home'], [-l + b, 'away']])])
    keys.push(['ou', 'Over/Under', 'ou', 2, [om, om - 0.25, om + 0.25, om + 0.5].map((l) => [[l, 'over'], [l, 'under']])])
    keys.push(['1x2', '1X2', 'win', 3, [[['_', 'home'], ['_', 'draw'], ['_', 'away']]]])
    keys.push(['oe', 'Odd/Even', 'other', 2, [[['_', 'odd'], ['_', 'even']]]])
    if (c.half) {
      const hs = st.halfScore || [0, 0]
      const h1 = -q4((m.xg[0] - m.xg[1]) * ((45 - (st.g || 0)) / 90))
      const o1 = q4(((m.xg[0] + m.xg[1]) * (45 - (st.g || 0))) / 90 + hs[0] + hs[1] - 0.25) + 0.25
      const b1 = `@${hs[0]}-${hs[1]}`
      keys.push(['hcp1h', '1st Half Handicap', 'hcp', 2, [[[h1 + b1, 'home'], [-h1 + b1, 'away']]]])
      keys.push(['ou1h', '1st Half O/U', 'ou', 2, [[[o1, 'over'], [o1, 'under']]]])
    }
    const scores = []
    const high = []
    for (let h = 0; h <= 7; h++) for (let a = 0; a <= 7; a++) {
      if (Math.max(h, a) <= 4) scores.push([`${h}-${a}`, 'score'])
      else if (Math.min(h, a) <= 5) high.push([`${h}-${a}`, 'score'])
    }
    keys.push(['cs', 'Correct Score', 'cs', 3, [[...scores, ['other', 'score']]]])
    if (m.sportId === 1) {
      keys.push(['highcs', 'High Odds Correct Score', 'cs', 3, [high]])
      keys.push(['anti', 'Reverse Correct Score', 'cs', 3, [scores.filter(([v]) => Math.max(...v.split('-')) <= 3)]])
      for (const [id, title] of [['homeExact','Home exact goals'], ['awayExact','Away exact goals']])
        keys.push([id, title, 'other', 4, [['0','1','2','3+'].map(n => ['_', n])], 'goals'])
      const outcomes = ['home','draw','away']
      keys.push(['threeWay', '3-way handicap', 'win', 3, [-2,-1,1,2].map(n => outcomes.map(side => [n,side]))])
      keys.push(['winBoth', '1X2 & Both teams to score', 'other', 2, outcomes.map(side => ['yes','no'].map(y => ['_', `${side}/${y}`])), 'goals'])
    }
    keys.push(['btts', 'Both Teams to Score', 'other', 2, [[['_', 'yes'], ['_', 'no']]]])
    // 附加玩法（第 6 项为详情页分类）
    keys.push(['dc', 'Double Chance', 'win', 3, [[['_', '1X'], ['_', '12'], ['_', 'X2']]]])
    keys.push(['dnb', 'Draw No Bet', 'win', 2, [[['_', 'home'], ['_', 'away']]]])
    if ((m.model.parts || 2) === 2) {
      if (c.half) keys.push(['1x21h', '1st Half 1X2', 'win', 3, [[['_', 'home'], ['_', 'draw'], ['_', 'away']]], 'half'])
      const R = ['home', 'draw', 'away']
      keys.push(['htft', 'Half-time/Full-time', 'other', 3, [R.flatMap((a) => R.map((b) => ['_', `${a}/${b}`]))], 'half'])
    }
    const n = c.cur[0] + c.cur[1] + 1
    keys.push(['ng', n === 1 ? 'First Goal' : `Goal ${n}`, 'other', 3, [[[n, 'home'], [n, 'none'], [n, 'away']]], 'goals'])
    keys.push(['tg', 'Total Goals', 'other', 4, [[['_', '0-1'], ['_', '2-3'], ['_', '4-6'], ['_', '7+']]], 'goals'])
    const cellsX = c.cells.map((x) => ({ x, p: x.p }))
    for (const [id, name, f] of [['tth', 'Home Team Goals O/U', (x) => x.h], ['tta', 'Away Team Goals O/U', (x) => x.a]]) {
      const t = bestHalfLine(cellsX, f)
      keys.push([id, name, 'ou', 2, [[[t, 'over'], [t, 'under']]], 'goals'])
    }
    if (m.corners) {
      // 角球 / 罚牌盘口（第 6 项为详情页分类）
      const hcpLines = (cells) => {
        const t = bestHalfLine(cells, (x) => x.h - x.a)
        return [-t, -t - 1, -t + 1].map((l) => [[l, 'home'], [-l, 'away']])
      }
      const ouLines = (cells) => {
        const t = bestHalfLine(cells, (x) => x.h + x.a)
        const min = cells[0].x.h + cells[0].x.a // 已发生的数量，低于它的线已无意义
        return [t, t - 1, t + 1].filter((l) => l > min).map((l) => [[l, 'over'], [l, 'under']])
      }
      const cc = (ctx.cnt_c = ctx.cnt_c || countCells(m, st, 'c', false))
      if (cc) {
        keys.push(['chcp', 'Corners Handicap', 'hcp', 2, hcpLines(cc), 'corners'])
        keys.push(['cou', 'Corners O/U', 'ou', 2, ouLines(cc), 'corners'])
        const ch = (ctx.cnt_ch = ctx.cnt_ch || countCells(m, st, 'c', true))
        if (ch) keys.push(['cou1h', '1st Half Corners O/U', 'ou', 2, ouLines(ch).slice(0, 1), 'corners'])
      }
      const kc = (ctx.cnt_k = ctx.cnt_k || countCells(m, st, 'k', false))
      if (kc) {
        keys.push(['khcp', 'Bookings Handicap', 'hcp', 2, hcpLines(kc), 'cards'])
        keys.push(['kou', 'Bookings O/U', 'ou', 2, ouLines(kc), 'cards'])
      }
    }
  } else if (kind === 'rally') {
    // 排球 / 乒乓球：让分（全场总分差）、总分大小、独赢、总分单双
    const c = ctx.nm || (ctx.nm = normalCtx(m, st))
    const step = m.model.avg > 30 ? 2 : 1
    const hm = Math.floor(-c.mu) + 0.5
    const om = Math.floor(c.tot) + 0.5
    const fr = m.model.unit === 'frame' // 台球：按局数开让局 / 总局数
    // 台球不会打平，±0.5 等同独赢，让局从 1.5 起开（强方让）
    const f = c.mu >= 0 ? -1 : 1
    const hl = fr ? [1.5, 2.5, -1.5, 3.5].map((x) => f * x) : [hm, hm - step, hm + step, hm - 2 * step]
    const [hn, on, en] = m.model.names || (fr ? ['Frame Handicap', 'Total Frames O/U', 'Total Frames Odd/Even'] : ['Point Handicap', 'Total Points O/U', 'Total Points Odd/Even'])
    keys.push(['hcp', hn, 'hcp', 2, hl.map((l) => [[l, 'home'], [-l, 'away']])])
    keys.push(['ou', on, 'ou', 2, (fr ? [om, om - 1, om + 1, om + 2] : [om, om - step * 2, om + step * 2, om + step * 4]).map((l) => [[l, 'over'], [l, 'under']])])
    keys.push(['ml', 'Winner (2-way)', 'win', 2, [[['_', 'home'], ['_', 'away']]]])
    keys.push(['oe', en, 'other', 2, [[['_', 'odd'], ['_', 'even']]]])
  } else if (kind === 'innings') {
    // 棒球：让分（让 1.5 分起）、总分大小、独赢、单双；板球：让分、总分大小、独赢、单双
    const c = ctx.nm || (ctx.nm = normalCtx(m, st))
    const bb = m.model.game === 'baseball'
    const f = c.mu >= 0 ? -1 : 1
    const hm = Math.floor(-c.mu) + 0.5
    const om = Math.floor(c.tot) + 0.5
    const hl = bb ? [1.5, 2.5, -1.5, 3.5].map((x) => f * x) : [hm, hm - 5, hm + 5, hm - 10]
    const ol = bb ? [om, om - 1, om + 1, om + 2] : [om, om - 10, om + 10, om + 20]
    keys.push(['hcp', 'Point Handicap', 'hcp', 2, hl.map((l) => [[l, 'home'], [-l, 'away']])])
    keys.push(['ou', 'Total Runs O/U', 'ou', 2, ol.map((l) => [[l, 'over'], [l, 'under']])])
    keys.push(['ml', 'Winner (2-way)', 'win', 2, [[['_', 'home'], ['_', 'away']]]])
    keys.push(['oe', 'Total Runs Odd/Even', 'other', 2, [[['_', 'odd'], ['_', 'even']]]])
  } else if (kind === 'fight') {
    // 格斗：是否打满全场、总回合数大小、独赢（拳击含平局）
    const t = st.t || 0
    const mdl = m.model
    const cands = []
    for (let x = Math.ceil(t); x < mdl.rounds; x++) cands.push(x + 0.5)
    cands.sort((a, b) => Math.abs(fightSurvive(mdl, t, a) - 0.5) - Math.abs(fightSurvive(mdl, t, b) - 0.5))
    keys.push(['dist', 'Go the Distance', 'other', 2, [[['_', 'yes'], ['_', 'no']]]])
    if (cands.length) keys.push(['ou', 'Total Rounds O/U', 'ou', 2, cands.slice(0, 3).map((l) => [[l, 'over'], [l, 'under']])])
    if (mdl.draw) keys.push(['1x2', '1X2', 'win', 3, [[['_', 'home'], ['_', 'draw'], ['_', 'away']]]])
    else keys.push(['ml', 'Winner (2-way)', 'win', 2, [[['_', 'home'], ['_', 'away']]]])
  } else if (kind === 'race') {
    // 赛车类：名次让分、两人名次和大小、对决胜负
    const c = ctx.nm || (ctx.nm = normalCtx(m, st))
    const step = m.model.field > 60 ? 5 : 1
    const hm = Math.floor(-c.mu / step) * step + 0.5
    const om = Math.floor(c.tot / step) * step + 0.5
    keys.push(['hcp', 'Position Handicap', 'hcp', 2, [hm, hm - step, hm + step, hm - 2 * step].map((l) => [[l, 'home'], [-l, 'away']])])
    keys.push(['ou', 'Total Positions O/U', 'ou', 2, [om, om - 2 * step, om + 2 * step, om + 4 * step].filter((l) => l > 2).map((l) => [[l, 'over'], [l, 'under']])])
    keys.push(['ml', 'Head to Head', 'win', 2, [[['_', 'home'], ['_', 'away']]]])
  } else if (kind === 'binary') {
    keys.push(['ml', 'Outcome', 'win', 2, [[['_', 'home'], ['_', 'away']]]])
  } else if (kind === 'golf') {
    // 高尔夫两人对决：让杆、总杆数大小、独赢（可打平）、总杆数单双
    const c = ctx.nm || (ctx.nm = normalCtx(m, st))
    const hm = Math.floor(-c.mu) + 0.5
    const om = Math.floor(c.tot) + 0.5
    keys.push(['hcp', 'Stroke Handicap', 'hcp', 2, [hm, hm - 1, hm + 1, hm - 2].map((l) => [[l, 'home'], [-l, 'away']])])
    keys.push(['ou', 'Total Strokes O/U', 'ou', 2, [om, om - 2, om + 2, om + 4].map((l) => [[l, 'over'], [l, 'under']])])
    keys.push(['1x2', '1X2', 'win', 3, [[['_', 'home'], ['_', 'draw'], ['_', 'away']]]])
    keys.push(['oe', 'Total Strokes Odd/Even', 'other', 2, [[['_', 'odd'], ['_', 'even']]]])
  } else if (kind === 'basket' && m.model.draw) {
    // 手球 / 水球 / 橄榄球：让球（让分）、大小、独赢（三项）、单双
    const c = ctx.nm || (ctx.nm = normalCtx(m, st))
    const step = m.model.step || 1
    const [hn, on, en] = m.model.names || ['Handicap', 'Over/Under', 'Odd/Even']
    const hm = Math.floor(-c.mu) + 0.5
    const om = Math.floor(c.tot) + 0.5
    keys.push(['hcp', hn, 'hcp', 2, [hm, hm - step, hm + step, hm - 2 * step].map((l) => [[l, 'home'], [-l, 'away']])])
    keys.push(['ou', on, 'ou', 2, [om, om - 2 * step, om + 2 * step, om + 4 * step].map((l) => [[l, 'over'], [l, 'under']])])
    keys.push(['1x2', '1X2', 'win', 3, [[['_', 'home'], ['_', 'draw'], ['_', 'away']]]])
    keys.push(['oe', en, 'other', 2, [[['_', 'odd'], ['_', 'even']]]])
  } else if (kind === 'basket' || kind === 'tennis') {
    const c = ctx.nm || (ctx.nm = normalCtx(m, st))
    const step = kind === 'basket' ? 2 : 1
    const hm = Math.floor(-c.mu) + 0.5
    const om = Math.floor(c.tot) + 0.5
    // 网球主盘为让盘（按盘分），让局（按局数）为附加盘口；中文盘口名与参考站一致
    if (kind === 'tennis') {
      const sl = m.gameP >= 0.5 ? -1.5 : 1.5
      keys.push(['hcpset', 'Set Handicap', 'hcp', 2, [[[sl, 'home'], [-sl, 'away']]]])
    }
    keys.push(['hcp', kind === 'tennis' ? 'Game Handicap' : 'Point Handicap', 'hcp', 2, [hm, hm - step, hm + step, hm - 2 * step].map((l) => [[l, 'home'], [-l, 'away']])])
    keys.push(['ou', kind === 'tennis' ? 'Total Games O/U' : 'Total Points O/U', 'ou', 2, [om, om - step * 1.5, om + step * 1.5, om + step * 3].map((l) => [[l, 'over'], [l, 'under']])])
    keys.push(['ml', kind === 'tennis' ? 'Match Winner (Tennis)' : 'Moneyline', 'win', 2, [[['_', 'home'], ['_', 'away']]]])
    keys.push(['oe', kind === 'tennis' ? 'Total Games Odd/Even' : 'Total Points Odd/Even', 'other', 2, [[['_', 'odd'], ['_', 'even']]]])
  } else {
    const fps = m.mapWord.startsWith('Map')
    const line = m.mapP >= 0.5 ? -1.5 : 1.5
    keys.push(['ml', 'Match Winner', 'win', 2, [[['_', 'home'], ['_', 'away']]]])
    keys.push(['hcpmap', 'Map Handicap', 'hcp', 2, [[[line, 'home'], [-line, 'away']]]])
    keys.push(['map1', `${m.mapWord.replace('{n}', 1)} Winner`, 'win', 2, [[['_', 'home'], ['_', 'away']]]])
    // 新增的守望先锋和火箭联盟只展示通用赛制盘口。
    if (m.sportId === 109 || m.sportId === 110) return keys
    const frac = st.mapNo === 1 ? st.mapFrac || 0 : 0
    const E = (st.map1Kills || 0) + 29.5 * (1 - frac)
    keys.push(['kills', `${m.mapWord.replace('{n}', 1)} Total ${fps ? 'Rounds' : 'Kills'}`, 'ou', 2, [[[Math.floor(E) + 0.5, 'over'], [Math.floor(E) + 0.5, 'under']]]])
    keys.push(['first', `${m.mapWord.replace('{n}', 1)} ${fps ? 'Pistol Round' : 'First Blood'}`, 'other', 2, [[['_', 'home'], ['_', 'away']]]])
  }
  return keys
}

export function buildMarkets(m, st, now) {
  const ctx = {}
  return marketKeys(m, st, ctx).map(([id, name, group, cols, lines, cat]) => ({
    id,
    name,
    group,
    cols,
    ...(cat ? { cat } : {}),
    lines: lines.map((sels, i) => ({
      main: i === 0,
      sels: sels.map(([param, side]) => {
        const sid = `${m.id}:${id}:${param}:${side}`
        const raw = priceOne(m, st, ctx, id, String(param), side)
        const s = { id: sid, name: group === 'cs' ? (param === 'other' ? 'Other' : param) : SIDE_NAMES[side] ?? side, odds: finalize(raw, sid, now) }
        if (st.status === 'pre') s.baseOdds = raw
        if (group === 'hcp' || group === 'ou' || id === 'threeWay') s.line = Number(String(param).split('@')[0])
        if (s.odds == null) s.closed = true
        return s
      }),
    })),
  }))
}

// 任意选项（包括当前未展示的盘口线）的实时报价；valuation=true 用于提前结算估值（不因比分变化关盘）
export function quote(selId, now = Date.now(), valuation = false) {
  const [mid, mk, param, side] = selId.split(':')
  const m = getStatic(mid)
  if (!m) return null
  if (stateAt(m, now).status === 'finished') return { odds: null, closed: true }
  const tb = bucketOf(now)
  const odds = finalize(priceOne(m, stateAt(m, tb), { valuation }, mk, param, side), selId, tb)
  return { odds, closed: odds == null }
}

// ---------- 结算 ----------
// 返回 win/half_win/push/half_lose/lose；结果未出返回 null
export function resolve(selId, now = Date.now()) {
  const [mid, mk, param, side] = selId.split(':')
  const m = getStatic(mid)
  if (!m) return 'void'
  const st = stateAt(m, now)
  const kind = m.model.kind
  const { L, base } = parseParam(param)
  const pick = (cond) => (cond ? 'win' : 'lose')
  if (kind === 'football' && CNT_MK[mk]) {
    if (!m.corners) return 'void'
    const [which, half] = CNT_MK[mk]
    if (half ? !st.halfDone : st.status !== 'finished') return null
    const [h, a] = which === 'k' ? st.cards : half ? st.cornersHalf : st.corners
    if (mk.endsWith('hcp')) return ahResult(sideDiff(side, h, a) + L)
    return ahResult((side === 'over' ? 1 : -1) * (h + a - L))
  }
  if (kind === 'football' && mk === 'ng') {
    // 第 n 个进球：一旦进球即可结算；完场仍未出现则「无进球」
    const n = L
    if (st.score[0] + st.score[1] >= n) return pick(side === (m.goals[n - 1].side ? 'away' : 'home'))
    return st.status === 'finished' ? pick(side === 'none') : null
  }
  if (kind === 'football') {
    const half = mk === 'hcp1h' || mk === 'ou1h' || mk === '1x21h'
    if (half ? !st.halfDone : st.status !== 'finished') return null
    const [h, a] = half ? st.halfScore : st.score
    if (mk === 'hcp' || mk === 'hcp1h') return ahResult(sideDiff(side, h - base[0], a - base[1]) + L)
    if (mk === 'ou' || mk === 'ou1h') return ahResult((side === 'over' ? 1 : -1) * (h + a - L))
    if (mk === '1x2') return pick(side === 'home' ? h > a : side === 'away' ? h < a : h === a)
    if (mk === 'oe') return pick(((h + a) % 2 === 1) === (side === 'odd'))
    if (mk === 'btts') return pick((h > 0 && a > 0) === (side === 'yes'))
    if (extraFootball.has(mk)) return pick(footballOutcome(mk, param, side, h, a))
    if (mk === '1x21h') return pick(res3(h, a) === side)
    if (mk === 'dc') return pick(DC[side].includes(res3(h, a)))
    if (mk === 'dnb') return h === a ? 'void' : pick(res3(h, a) === side)
    if (mk === 'htft') return pick(side === `${res3(st.halfScore[0], st.halfScore[1])}/${res3(h, a)}`)
    if (mk === 'tth' || mk === 'tta') return ahResult((side === 'over' ? 1 : -1) * ((mk === 'tth' ? h : a) - L))
    if (mk === 'tg') return pick(tgBand(h + a) === side)
  } else if (kind === 'fight') {
    if (st.status !== 'finished') return null
    const w = m.end.winner
    if (mk === 'dist') return pick((m.end.method === 'Decision') === (side === 'yes'))
    if (mk === 'ou') return pick(side === 'over' ? m.total > L : m.total < L) // 回合数为连续值，x.5 线直接比较（不按亚盘取整）
    if (mk === '1x2') return pick(side === 'home' ? w === 0 : side === 'away' ? w === 1 : w === -1)
    if (mk === 'ml') return w === -1 ? 'void' : pick(side === 'home' ? w === 0 : w === 1)
  } else if (kind === 'binary') {
    if (st.status !== 'finished') return null
    if (mk === 'ml') return pick(side === 'home' ? m.yes : !m.yes)
  } else if (kind === 'basket' || kind === 'tennis' || kind === 'rally' || kind === 'innings' || kind === 'golf' || kind === 'race') {
    if (st.status !== 'finished') return null
    let d, t
    if (kind === 'golf' || kind === 'race') {
      d = st.score[1] - st.score[0] // 杆数少者胜
      t = st.score[0] + st.score[1]
    } else if (kind === 'innings') {
      d = st.score[0] - st.score[1]
      t = st.score[0] + st.score[1]
    } else if (kind === 'rally') {
      d = st.pointTot[0] - st.pointTot[1]
      t = st.played
    } else if (kind === 'basket') {
      d = st.score[0] - st.score[1]
      t = st.score[0] + st.score[1]
    } else {
      d = st.gameDiff
      t = st.played
    }
    const win = kind === 'tennis' || kind === 'rally' ? st.score[0] > st.score[1] : d > 0
    if (mk === 'hcpset') return ahResult(sideDiff(side, st.score[0], st.score[1]) + L) // 让盘：按盘分结算
    if (mk === 'hcp') return ahResult((side === 'home' ? d : -d) + L)
    if (mk === 'ou') return ahResult((side === 'over' ? 1 : -1) * (t - L))
    if (mk === 'ml') return pick(side === 'home' ? win : !win)
    if (mk === '1x2') return pick(side === 'home' ? d > 0 : side === 'away' ? d < 0 : d === 0)
    if (mk === 'oe') return pick((t % 2 === 1) === (side === 'odd'))
  } else {
    if (mk === 'ml' || mk === 'hcpmap') {
      if (st.status !== 'finished') return null
      const [x, y] = st.score
      if (mk === 'ml') return pick(side === 'home' ? x > y : y > x)
      return ahResult(sideDiff(side, x, y) + L)
    }
    if (!st.map1Done) return null
    const m1 = m.maps[0]
    if (mk === 'map1') return pick((m1.winner === 0) === (side === 'home'))
    if (mk === 'kills') return ahResult((side === 'over' ? 1 : -1) * (m1.kills - L))
    if (mk === 'first') return pick((m1.fb === 0) === (side === 'home'))
  }
  return 'void'
}

// ---------- 赛程窗口 ----------
function eachFixture(L, kFrom, kTo, fn) {
  for (let k = kFrom; k <= kTo; k++) for (let j = 0; j < L.perRound; j++) fn(idOf(k, L.gi, j), k)
}

// 当前需要展示的比赛 ID：进行中 + 未来 3 小时 + 未来 3 天的部分早盘
export function windowIds(now = Date.now()) {
  const ids = []
  for (const L of ALL_LEAGUES) {
    const kNow = Math.floor((now - L.offset) / GAP)
    eachFixture(L, kNow - 1, Math.floor((now + DENSE_WINDOW - L.offset) / GAP), (id) => {
      const m = getStatic(id)
      if (m.endTime > now) ids.push(id)
    })
    const kEnd = Math.floor((now + EARLY_DAYS * 86400000 - L.offset) / GAP)
    for (let k = Math.floor((now + DENSE_WINDOW - L.offset) / GAP) + 1; k <= kEnd; k++) {
      if ((k + L.gi * 3) % 32 !== 0) continue
      for (let j = 0; j < L.perRound; j++) ids.push(idOf(k, L.gi, j))
    }
  }
  return ids
}

// Last completed home fixtures only. Never use the upcoming game's generated result.
export function homeHistory(id, now, limit = 10) {
  const match = getStatic(id)
  if (match?.sportId !== 1) return []
  const league = ALL_LEAGUES[match.gi]
  const rows = []
  const start = Math.floor((now - league.offset) / GAP)
  for (let k = start; k > start - 180 && rows.length < limit; k--) {
    for (let i = 0; i < league.perRound; i++) {
      const past = getStatic(idOf(k, league.gi, i))
      if (past.home !== match.home || past.endTime > now || past.id === id) continue
      rows.push({ id: past.id, time: past.endTime, score: resultOf(past.id, now).score })
    }
  }
  return rows
}

// 某时间段内完场的比赛（赛果页）
export function finishedBetween(from, to) {
  const list = []
  for (const L of ALL_LEAGUES) {
    eachFixture(L, Math.floor((from - 3600000 - L.offset) / GAP), Math.floor((to - L.offset) / GAP), (id) => {
      const m = getStatic(id)
      if (m.endTime > from && m.endTime <= to) list.push(m)
    })
  }
  return list.sort((a, b) => b.endTime - a.endTime)
}

// ---------- 对外的比赛对象 ----------
export function statusOf(m, st, now) {
  if (st.status === 'live') return 'live'
  if (st.status === 'finished') return 'finished'
  const midnight = new Date(now)
  midnight.setHours(24, 0, 0, 0)
  return m.startTime < midnight.getTime() ? 'today' : 'early'
}

export function makeMatch(id, now = Date.now()) {
  const s = getStatic(id)
  if (!s) return null
  const m = {
    id: s.id,
    sportId: s.sportId,
    section: s.section,
    league: s.league,
    leagueColor: s.leagueColor,
    home: s.home,
    away: s.away,
    startTime: s.startTime,
    endTime: s.endTime,
    hot: s.hot,
    bo: s.bo,
    format: s.model.kind === 'basket' ? `${s.model.q}×${s.model.qGame}`
      : s.model.kind === 'rally' ? `BO${(s.model.need || 3) * 2 - 1}`
        : s.model.kind === 'tennis' ? 'BO3' : s.bo ? `BO${s.bo}` : '',
    marketCount: 0,
    markets: [],
  }
  updateMatch(m, now, true)
  return m
}

// 原地更新（保持响应式对象不变）；reprice 时刷新赔率
export function updateMatch(m, now, reprice) {
  if (now < m.startTime && (m.status === 'today' || m.status === 'early')) {
    m.status = statusOf(m, { status: 'pre' }, now)
    if (!reprice) return m
    // Until kickoff only the time-based adjustment changes. Reuse the pre-match probabilities.
    const next = m.markets.map(mk => ({
      ...mk,
      lines: mk.lines.map(line => ({
        ...line,
        sels: line.sels.map(sel => {
          const odds = finalize(sel.baseOdds, sel.id, now)
          return odds === sel.odds ? sel : { ...sel, odds, closed: odds == null }
        }),
      })),
    }))
    mergeMarkets(m, next, now)
    return m
  }
  const s = getStatic(m.id)
  const st = stateAt(s, now)
  const status = statusOf(s, st, now)
  const statusChanged = m.status !== status
  m.status = status
  m.period = st.period
  m.clock = st.clock
  m.clockText = st.clockText
  m.paused = !!st.paused
  const prev = m.score ? m.score.join('-') : ''
  m.score = st.status === 'pre' ? null : st.score
  m.halfScore = st.halfScore
  m.events = st.events
  if (s.corners) {
    m.corners = st.status === 'pre' ? null : st.corners
    m.cards = st.status === 'pre' ? null : st.cards
    m.reds = st.reds
  }
  m.clockLabel = clockLabel(s, st)
  m.periods = periodsOf(s, st)
  if (s.model.kind === 'maps') m.mapNo = st.mapNo
  // 进球/得分后短暂封盘
  if (status === 'live' && prev && m.score && prev !== m.score.join('-') && s.model.kind !== 'basket' && s.model.kind !== 'golf' && s.model.kind !== 'race' && s.model.game !== 'cricket') m.lockedUntil = now + 8000
  m.locked = status === 'finished' || (m.lockedUntil || 0) > now
  if (reprice || statusChanged) {
    const tb = bucketOf(now)
    mergeMarkets(m, st.status === 'finished' ? buildMarkets(s, st, now) : buildMarkets(s, stateAt(s, tb), tb), now)
  }
  return m
}

const mmss = (sec) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`
function clockLabel(s, st) {
  if (st.status !== 'live') return ''
  if (s.model.kind === 'tennis') return `Games ${st.clockText}`
  if (s.model.game === 'cricket') {
    if (st.paused) return ''
    const side = st.innNo === 0 ? s.first : 1 - s.first
    return `${st.score[side]}/${st.wk[side]} (${st.oversDone[side]} ov)`
  }
  if (s.model.game === 'baseball' || s.model.kind === 'golf') return ''
  if (s.model.kind === 'race') return s.model.km ? `${s.model.laps - st.k} km to go` : `Lap ${st.k + 1}/${s.model.laps}`
  if (s.model.kind === 'binary') return `Yes ${Math.round(sigmoid(st.logit) * 100)}%`
  if (s.model.kind === 'rally') return s.model.unit === 'frame' ? '' : `Points ${st.clockText}`
  if (st.paused) return ''
  return mmss(st.clock)
}

// 分节比分：足球 半场/全场，篮球 每节，网球 每盘局分，电竞 每张地图
export function periodsOf(s, st) {
  if (st.status === 'pre') return []
  const kind = s.model.kind
  if (kind === 'football' && st.partScores) return st.partScores.slice(0, st.partsShown).map((score, i) => ({ label: `Period ${i + 1}`, score }))
  if (kind === 'football') {
    const out = [{ label: 'HT', score: st.halfScore }]
    if (st.halfDone) out.push({ label: st.status === 'finished' ? 'FT' : 'Now', score: st.score })
    return out
  }
  if (kind === 'basket') {
    const out = []
    const qg = s.model.qGame
    for (let qi = 0; qi < s.model.q; qi++) {
      const a = qi * qg
      if (st.g <= a && !(st.g === 0 && qi === 0)) break
      const b = Math.min(st.g, (qi + 1) * qg)
      const at = (side, g) => {
        const i = Math.min(Math.floor(g), s.inc[side].length)
        return i >= s.inc[side].length ? s.cum[side][i] : s.cum[side][i] + (s.model.gen ? 0 : Math.floor(s.inc[side][i] * (g - i)))
      }
      out.push({ label: s.model.halves ? ['1st Half', '2nd Half'][qi] : `Q${qi + 1}`, score: [0, 1].map((side) => at(side, b) - at(side, a)) })
    }
    return out
  }
  if (kind === 'fight') return st.status === 'finished' ? [{ label: s.end.winner === -1 ? 'Draw' : s.end.method, score: st.score, note: `R${s.end.round}` }] : []
  if (kind === 'race') {
    const out = [{ label: 'Grid Position', score: s.grid }]
    if (st.status === 'finished') out.push({ label: 'Finishing Position', score: st.score })
    return out
  }
  if (kind === 'binary') return []
  if (kind === 'golf') {
    const k = st.holesDone
    const sum = (a, b) => [0, 1].map((side) => s.holes.slice(a, b).reduce((x, h) => x + h[side], 0))
    const out = [{ label: 'Front 9', score: sum(0, Math.min(k, 9)) }]
    if (k > 9) out.push({ label: 'Back 9', score: sum(9, k) })
    return out
  }
  if (kind === 'innings' && s.model.game === 'baseball') {
    // 每局得分（客队上半局、主队下半局）
    const out = []
    for (const h of s.halves.slice(0, st.halvesDone)) {
      let row = out.find((x) => x.inn === h.inn)
      if (!row) out.push((row = { inn: h.inn, label: String(h.inn), score: [0, 0] }))
      row.score[h.side] += h.r
    }
    return out.map(({ label, score }) => ({ label, score }))
  }
  if (kind === 'innings') {
    // 板球：每局「得分/出局（轮数）」
    const out = []
    for (const [i, inn] of s.inns.entries()) {
      if (!st.oversDone[inn.side] && !(i === 0 && st.status !== 'pre')) continue
      const score = [0, 0]
      score[inn.side] = st.score[inn.side]
      out.push({ label: i === 0 ? '1st Innings' : '2nd Innings', score, note: `${st.score[inn.side]}/${st.wk[inn.side]} (${st.oversDone[inn.side]} ov)` })
    }
    return out
  }
  if (kind === 'rally' && s.model.unit === 'frame') return [] // 台球：比分即局分，不逐局列出
  if (kind === 'rally') {
    const out = []
    let n = 0
    for (let gi = 0; gi < s.games.length; gi++) {
      const c = [0, 0]
      for (const w of s.games[gi]) {
        if (n >= st.played) break
        c[w]++
        n++
      }
      if (c[0] + c[1] === 0 && gi > 0) break
      out.push({ label: `${s.model.word} ${gi + 1}`, score: c })
    }
    return out
  }
  if (kind === 'tennis') {
    const out = []
    let n = 0
    for (let si = 0; si < s.sets.length; si++) {
      const c = [0, 0]
      for (const w of s.sets[si]) {
        if (n >= st.played) break
        c[w]++
        n++
      }
      if (c[0] + c[1] === 0 && si > 0) break
      out.push({ label: `Set ${si + 1}`, score: c })
    }
    return out
  }
  return s.maps.slice(0, st.mapsDone).map((mp, i) => ({
    label: s.mapWord.replace('{n}', i + 1),
    score: mp.winner === 0 ? [1, 0] : [0, 1],
    note: s.sportId === 109 || s.sportId === 110 ? '' : `${s.mapWord.startsWith('Map') ? 'Rounds' : 'Kills'} ${mp.kills}`,
  }))
}

// 完场摘要（赛果页 / 注单）
export function resultOf(id, now = Date.now()) {
  const s = getStatic(id)
  if (!s) return null
  const st = stateAt(s, now)
  return { status: st.status, score: st.score, halfScore: st.halfScore, periods: periodsOf(s, st), events: st.events || [], corners: st.corners, cornersHalf: st.cornersHalf, cards: st.cards }
}

function mergeMarkets(m, next, now) {
  for (let i = 0; i < next.length; i++) {
    const market = next[i]
    const previous = m.markets[i]?.id === market.id ? m.markets[i] : m.markets.find(old => old.id === market.id)
    if (!previous) continue
    for (let j = 0; j < market.lines.length; j++) {
      const old = previous.lines[j]?.sels
      if (!old) continue
      market.lines[j].sels.forEach((sel, k) => {
        const prev = old[k]
        if (prev?.id !== sel.id || prev.odds == null || sel.odds == null || prev.odds === sel.odds) return
        sel.trend = sel.odds > prev.odds ? 'up' : 'down'
        sel.trendAt = now
      })
    }
  }
  m.marketCount = next.length
  m.markets = next
}

// ---------- 实时追踪 ----------
// 足球类：按比赛分钟生成进攻 / 危险进攻 / 射门流（与真实进球、角球、罚牌一致）；篮球类：按得分推导投篮数据
export function trackerSupported(m) {
  const k = m?.model?.kind
  return k === 'football' || (k === 'basket' && !m.model.gen)
}
function footballScript(m) {
  if (m._trk) return m._trk
  const r = rng(m.id * 7727 + 3)
  const wh = clamp(0.5 + (m.strength - 0.5) * 0.8, 0.25, 0.75)
  const pois = (l) => poissonSample(r, l, 8)
  const mins = []
  for (let i = 1; i <= 90; i++) {
    const att = [pois(2.2 * wh), pois(2.2 * (1 - wh))]
    const dang = att.map((a) => Array.from({ length: a }, () => r() < 0.45).filter(Boolean).length)
    const son = [0, 1].map((sd) => (r() < 0.05 * (sd ? 1 - wh : wh) * 2 ? 1 : 0))
    const soff = [0, 1].map((sd) => (r() < 0.07 * (sd ? 1 - wh : wh) * 2 ? 1 : 0))
    mins.push({ att, dang, son, soff, y: [r(), r(), r(), r()], lead: att[0] === att[1] ? (r() < wh ? 0 : 1) : att[0] > att[1] ? 0 : 1 })
  }
  // 进球必为射正；进球前一分钟必有该队危险进攻
  for (const g of m.goals) {
    const x = mins[g.min - 1]
    x.son[g.side]++
    x.goal = g.side
    x.dang[g.side] = Math.max(1, x.dang[g.side])
    x.att[g.side] = Math.max(x.dang[g.side], x.att[g.side])
  }
  for (const c of m.corners || []) mins[c.min - 1].corner = c.side
  for (const c of m.cards || []) mins[c.min - 1].card = { side: c.side, red: c.red }
  m._trk = mins
  return mins
}
const mirror = (side, x) => (side ? 100 - x : x)
export function trackerAt(id, now = Date.now()) {
  const m = getStatic(id)
  if (!m || !trackerSupported(m)) return null
  const st = stateAt(m, now)
  if (m.model.kind === 'basket') return basketTracker(m, st)
  const mins = footballScript(m)
  const g = st.status === 'pre' ? 0 : st.g
  const done = Math.floor(g + 1e-9) // 已完成的分钟数（第 1…done 分钟）
  const sum = (k) => [0, 1].map((sd) => mins.slice(0, done).reduce((a, x) => a + x[k][sd], 0))
  const att = sum('att')
  const stats = {
    attacks: att,
    dangerous: sum('dang'),
    shotsOn: sum('son'),
    shotsOff: sum('soff'),
    possession: [Math.round(((att[0] + 6) / (att[0] + att[1] + 12)) * 100)].map((h) => [h, 100 - h])[0],
  }
  if (st.corners) Object.assign(stats, { corners: st.corners, yellow: [0, 1].map((sd) => st.cards[sd] - st.reds[sd]), red: st.reds })
  let state
  let ball = { x: 50, y: 50 }
  if (st.status !== 'live') state = { key: st.status === 'pre' ? 'pre' : 'ended' }
  else if (st.paused) state = { key: 'break' }
  else {
    const f = g - done
    const prev = mins[done - 1] // 刚结束的一分钟（进球 / 角球 / 罚牌发生在分钟末）
    const cur = mins[Math.min(89, done)] // 正在进行的一分钟
    const slot = Math.min(3, Math.floor(f * 4))
    const yy = 18 + cur.y[slot] * 64
    if (prev?.goal != null && f < 0.6) {
      state = { key: 'goal', side: prev.goal }
      ball = { x: mirror(prev.goal, 98), y: 50 }
    } else if (prev?.goal != null) {
      state = { key: 'kickoff', side: 1 - prev.goal }
      ball = { x: 50, y: 50 }
    } else if (prev?.card && f < 0.4) {
      state = { key: prev.card.red ? 'red' : 'yellow', side: prev.card.side }
      ball = { x: mirror(1 - prev.card.side, 55 + prev.y[0] * 20), y: 20 + prev.y[1] * 60 }
    } else if (prev?.corner != null && f < 0.5) {
      state = { key: 'corner', side: prev.corner }
      ball = { x: mirror(prev.corner, 99), y: prev.y[2] < 0.5 ? 2 : 98 }
    } else {
      // 本分钟有进球：依次 进攻 → 危险进攻 → 射门
      const side = cur.goal ?? cur.lead
      const hasShot = cur.son[side] + cur.soff[side] > 0
      const steps = cur.goal != null ? ['attack', 'dangerous', 'dangerous', 'shot_on'] : ['safe', 'attack', cur.dang[side] ? 'dangerous' : 'attack', hasShot ? (cur.son[side] ? 'shot_on' : 'shot_off') : cur.dang[side] ? 'dangerous' : 'attack']
      const key = steps[slot]
      const depth = { safe: 40 + cur.y[3] * 15, attack: 62 + cur.y[3] * 10, dangerous: 80 + cur.y[3] * 6, shot_on: 92, shot_off: 92 }[key]
      state = { key, side }
      ball = { x: mirror(side, depth), y: key.startsWith('shot') ? 35 + cur.y[slot] * 30 : yy }
    }
  }
  const events = [
    ...m.goals.map((x) => ({ min: x.min, side: x.side, type: 'goal' })),
    ...(m.cards || []).map((x) => ({ min: x.min, side: x.side, type: x.red ? 'red' : 'yellow' })),
    ...(m.corners || []).map((x) => ({ min: x.min, side: x.side, type: 'corner' })),
  ]
    .filter((x) => x.min <= g)
    .sort((a, b) => b.min - a.min)
    .slice(0, 6)
    .map((x) => (m.model.mins ? { ...x, min: Math.max(1, Math.ceil((x.min * m.model.mins) / 90)) } : x))
  return { kind: 'football', state, ball, stats, events }
}
// 篮球：最近一次得分方、投篮分解（三分 / 两分 / 罚球）、最大领先
function basketTracker(m, st) {
  const mdl = m.model
  const n = m.inc[0].length
  const g = st.status === 'pre' ? 0 : Math.min(st.g, n)
  const i = Math.min(Math.floor(g), n - 1)
  const f = g - Math.floor(g)
  let state = { key: st.status === 'pre' ? 'pre' : st.status === 'finished' ? 'ended' : 'break' }
  let ball = { x: 50, y: 50 }
  if (st.status === 'live' && !st.paused) {
    // 本分钟内最近一次得分（分数按分钟内均匀递增）
    let best = null
    for (const sd of [0, 1]) {
      const inc = m.inc[sd][i]
      const k = Math.floor(inc * f)
      if (k > 0) {
        const t = k / inc
        if (!best || t > best.t) best = { sd, t }
      }
    }
    const r = rng(m.id * 31 + i * 7 + Math.floor(f * 4))
    if (best && f - best.t < 0.25) {
      state = { key: 'score', side: best.sd }
      ball = { x: mirror(best.sd, 91), y: 50 }
    } else {
      const side = r() < 0.5 ? 0 : 1
      state = { key: 'attack', side }
      ball = { x: mirror(side, 60 + r() * 25), y: 20 + r() * 60 }
    }
  }
  const pts = st.score || [0, 0]
  const shape = (p, sd) => {
    const r = rng(m.id * 13 + sd)
    const three = Math.floor((p * (0.28 + r() * 0.08)) / 3)
    const ft = Math.floor(p * (0.14 + r() * 0.06))
    const rest = p - three * 3 - ft
    return { three, two: Math.floor(rest / 2), ft: ft + (rest % 2) }
  }
  const s0 = shape(pts[0], 0)
  const s1 = shape(pts[1], 1)
  let lead = [0, 0]
  for (let k = 0; k <= i; k++) {
    const d = m.cum[0][k] - m.cum[1][k]
    if (d > lead[0]) lead[0] = d
    if (-d > lead[1]) lead[1] = -d
  }
  const stats = { threes: [s0.three, s1.three], twos: [s0.two, s1.two], freeThrows: [s0.ft, s1.ft], maxLead: lead }
  return { kind: 'basket', state, ball, stats, events: [], halves: !!mdl.halves }
}
