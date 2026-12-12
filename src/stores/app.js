import { shallowReactive } from 'vue'
import { defineStore } from 'pinia'
import { getNotices } from '../mock/notices.js'
import { seedSettledRecords, selectionLabel, SPORTS } from '../mock/data.js'
import { getSeason, isOutrightId, makeOutright, outrightResult, outrightWindowIds, resolveOutright, updateOutright } from '../mock/outright.js'
import { getVirtualById, isVirtualId, resolveSelection } from '../mock/virtual.js'
import { getStatic, isEngineId, makeMatch, quote, resolve, resultOf, updateMatch, windowIds } from '../mock/engine.js'

const LS_KEY = 'sport-h5-state-en'
const load = () => {
  if (typeof window === 'undefined') return {}
  try {
    return JSON.parse(localStorage.getItem(LS_KEY)) || {}
  } catch {
    return {}
  }
}
const saved = load()

export const MIN_STAKE = 10
export const MAX_STAKE = 50000
export const RESERVE_TTL = 30 * 60000 // 预约有效期 30 分钟
const KEEP_FINISHED = 5 * 60000 // 完场比赛在列表中保留（供详情页查看）
const round2 = (n) => Math.round(n * 100) / 100
const LEG_FACTOR = { push: 1, void: 1, half_lose: 0.5, lose: 0 }
// 复式串关：n 场中取 k 场的全部组合；systemOptions 给出投注单可选的串关方式
function combosOf(n, k, from = 0, pre = [], out = []) {
  if (pre.length === k) out.push(pre)
  else for (let i = from; i <= n - (k - pre.length); i++) combosOf(n, k, i + 1, [...pre, i], out)
  return out
}
export function systemOptions(n) {
  if (n < 2) return []
  const opts = [{ key: String(n), k: n, combos: combosOf(n, n) }]
  for (let k = 2; k < n; k++) opts.push({ key: String(k), k, combos: combosOf(n, k) })
  if (n >= 3) {
    const all = []
    for (let k = 2; k <= n; k++) all.push(...combosOf(n, k))
    opts.push({ key: 'all', k: 0, combos: all })
  }
  return opts.map((o) => ({ ...o, count: o.combos.length }))
}
// 串关方式名称：{n}串1（×组合数）/ {n}串{m}
export function sysLabel(o, n) {
  return o.k ? { key: '{n}-Fold', params: { n: o.k }, times: o.count > 1 ? o.count : 0 } : { key: '{n}-Leg System ({m} bets)', params: { n, m: o.count }, times: 0 }
}
const comboValue = (combos, vals) => combos.reduce((a, c) => a + c.reduce((x, i) => x * vals[i], 1), 0)
const legFactor = (res, odds) => (res === 'win' ? odds : res === 'half_win' ? (1 + odds) / 2 : LEG_FACTOR[res])

// Each tick replaces entire market and score snapshots. Only track the fixture's top-level fields.
const reactiveMatch = (id, now) => shallowReactive(makeMatch(id, now))

function buildMatches(now) {
  const live = windowIds(now)
    .map((id) => reactiveMatch(id, now))
    .sort((a, b) => a.startTime - b.startTime)
  return [...live, ...outrightWindowIds(now).map((id) => makeOutright(id, now))]
}

export const useAppStore = defineStore('app', {
  state: () => ({
    user: saved.user || null,
    balance: saved.balance ?? 100000,
    hideBalance: false,
    settings: {
      theme: 'light', // light | dark | system
      lang: 'en', // en | zh | zh-Hant | vi，默认英语，用户可在侧边菜单或登录页切换
      oddsFormat: 'eu',
      listMarket: 'hcp', // hcp: 让球/大小 优先, 1x2: 独赢优先
      acceptOdds: 'better', // better | any | none
      cashout: 'none',
      reserveDeduct: 'none', // accept: 预约时即扣款 | none: 成交时才扣款
      rise: 'red', // red: 红涨绿跌 | green: 绿涨红跌
      quickSingle: [50, 100, 500, 1000, 5000], // 投注单快捷金额（单关 / 串关分别设置）
      quickParlay: [50, 100, 500, 1000, 5000],
      sortBy: 'league', // 首页默认排序：league | time
      ...(saved.settings || {}),
    },
    favorites: saved.favorites || [],
    readNotices: saved.readNotices || [],
    records: saved.records || seedSettledRecords(),
    matches: buildMatches(Date.now()),
    slip: [], // 投注单选项
    slipOpen: false,
    toast: '',
    now: Date.now(),
  }),

  getters: {
    sports: () => SPORTS,
    matchById: (s) => (id) => (isVirtualId(id) ? getVirtualById(id) : s.matches.find((m) => m.id === Number(id))),
    pendingCount: (s) => s.records.filter((r) => r.status === 'confirmed' || r.status === 'reserved').length,
    // 公告每分钟刷新一次（含自动生成的冠军赛果公告）
    notices: (s) => getNotices(Math.floor(s.now / 60000) * 60000),
    unreadNotices() {
      return this.notices.filter((n) => !this.readNotices.includes(n.id))
    },
    slipIds: (s) => new Set(s.slip.map((x) => x.selId)),
    canParlay: (s) => s.slip.length >= 2 && new Set(s.slip.map((x) => x.matchId)).size === s.slip.length,
  },

  actions: {
    persist() {
      localStorage.setItem(
        LS_KEY,
        JSON.stringify({ user: this.user, balance: this.balance, settings: this.settings, favorites: this.favorites, records: this.records, readNotices: this.readNotices }),
      )
    },
    login(username) {
      this.user = { username }
      this.persist()
    },
    logout() {
      this.user = null
      this.slip = []
      this.persist()
    },
    readNotice(...ids) {
      for (const id of ids) if (!this.readNotices.includes(id)) this.readNotices.push(id)
      if (this.readNotices.length > 200) this.readNotices.splice(0, this.readNotices.length - 200)
      this.persist()
    },
    // msg 为英文原文（作为翻译 key），params 为插值参数，显示时再翻译
    showToast(msg, params) {
      this.toast = params ? { key: msg, params } : msg
      clearTimeout(this._toastTimer)
      this._toastTimer = setTimeout(() => (this.toast = ''), 2000)
    },
    toggleFavorite(id) {
      const i = this.favorites.indexOf(id)
      i >= 0 ? this.favorites.splice(i, 1) : this.favorites.push(id)
      this.persist()
    },
    refreshRecords() {
      this.now = Date.now()
      this.settleBets()
      this.processReservations()
    },
    refreshBalance() {
      this.refreshRecords()
      this.showToast('Balance refreshed')
    },

    findSelection(matchId, selId) {
      const m = this.matchById(matchId)
      if (!m) return null
      for (const mk of m.markets)
        for (const ln of mk.lines)
          for (const s of ln.sels) if (s.id === selId) return { match: m, market: mk, line: ln, sel: s }
      return null
    },
    // 选项当前状态：{ odds, closed }；引擎赛事可报价任意盘口线（含已从列表移走的旧盘口线）
    currentSel(matchId, selId, valuation = false) {
      if (isEngineId(matchId)) {
        const q = quote(selId, Date.now(), valuation)
        if (!q) return null
        const m = this.matches.find((x) => x.id === Number(matchId))
        return { odds: q.odds, closed: q.closed || (!valuation && !!m?.locked) }
      }
      const f = this.findSelection(matchId, selId)
      if (!f) return null
      const m = f.match
      return { odds: f.sel.odds, closed: !!m.locked || !!(m.kickoff && Date.now() >= m.kickoff) }
    },
    // 详情页打开任意引擎赛事（包括已完场、已移出列表的）
    ensureMatch(id) {
      id = Number(id)
      if (!isEngineId(id) && !isOutrightId(id)) return
      this._pinned = this._pinned || new Map()
      this._pinned.set(id, Date.now())
      if (this.matches.some((m) => m.id === id)) return
      if (isOutrightId(id)) getSeason(id) && this.matches.push(makeOutright(id, Date.now()))
      else if (getStatic(id)) this.matches.push(reactiveMatch(id, Date.now()))
    },

    toggleSelection(matchId, selId, { openSlip = true } = {}) {
      const idx = this.slip.findIndex((x) => x.selId === selId)
      if (idx >= 0) {
        this.slip.splice(idx, 1)
        if (!this.slip.length) this.slipOpen = false
        return
      }
      const found = this.findSelection(matchId, selId)
      if (!found) return
      const { match, market, line, sel } = found
      if (match.locked || sel.closed || sel.odds == null || match.status === 'finished' || (match.kickoff && Date.now() >= match.kickoff))
        return this.showToast('Market suspended')
      // 同一场比赛只保留一个选项（与参考站一致：同场替换）
      const same = this.slip.findIndex((x) => x.matchId === matchId)
      const item = {
        selId,
        matchId,
        marketId: market.id,
        marketName: market.name,
        label: selectionLabel(match, market, line, sel),
        odds: sel.odds,
        matchName: match.outright || !match.away ? match.home : `${match.home} vs ${match.away}`,
        section: match.section || 'sport',
        league: match.league,
        live: match.status === 'live',
        startTime: match.kickoff || match.startTime,
        stake: '',
        reservable: match.section !== 'virtual' && !match.outright,
        reserve: false,
        target: null,
        closed: false,
      }
      if (same >= 0) this.slip.splice(same, 1, item)
      else this.slip.push(item)
      if (this.slip.length > 10) this.slip.shift()
      if (openSlip) this.slipOpen = true
    },
    removeSelection(selId) {
      this.toggleSelection(null, selId)
    },
    clearSlip() {
      this.slip = []
      this.slipOpen = false
    },

    // 返回 { ok, message }
    placeBets(mode, parlayStake) {
      // 检查赔率变化
      let changed = false
      for (const item of this.slip) {
        const c = this.currentSel(item.matchId, item.selId)
        if (!c || c.closed || c.odds == null) return { ok: false, message: '{sel} is suspended, please remove it before betting', params: { sel: item.label } }
        const now = c.odds
        if (mode !== 'parlay' && item.reserve) continue
        if (now !== item.odds) {
          const accept = this.settings.acceptOdds === 'any' || (this.settings.acceptOdds === 'better' && now > item.odds)
          if (!accept) changed = true
          item.odds = now
        }
      }
      if (changed) return { ok: false, message: 'Odds changed, please confirm and try again' }

      const bets = []
      if (mode === 'parlay') {
        // parlayStake: { 串关方式 key: 每注金额 }
        const n = this.slip.length
        const odds = this.slip.map((x) => x.odds)
        for (const o of systemOptions(n)) {
          const unit = Number(parlayStake?.[o.key])
          if (!(unit > 0)) continue
          const ret = comboValue(o.combos, odds)
          if (o.k === n) bets.push({ type: 'parlay', legs: this.slip, odds: round2(ret), stake: unit, unit })
          else bets.push({ type: 'system', legs: this.slip, odds: round2(ret / o.count), stake: round2(unit * o.count), unit, potential: round2(unit * ret), sys: { k: o.k, n, count: o.count }, combos: o.combos })
        }
      } else {
        for (const it of this.slip) {
          if (!(Number(it.stake) > 0)) continue
          const cur = this.currentSel(it.matchId, it.selId).odds
          // 预约赔率已达到则直接按当前赔率成交
          if (it.reserve && it.target > cur) bets.push({ type: 'single', legs: [{ ...it, odds: it.target }], odds: it.target, stake: Number(it.stake), reserve: true })
          else bets.push({ type: 'single', legs: [{ ...it, odds: cur }], odds: cur, stake: Number(it.stake) })
        }
      }
      if (!bets.length) return { ok: false, message: 'Please enter a stake' }
      for (const b of bets) {
        if ((b.unit ?? b.stake) < MIN_STAKE || b.stake > MAX_STAKE) return { ok: false, message: 'Stake limit {min}-{max}', params: { min: MIN_STAKE, max: MAX_STAKE.toLocaleString() } }
      }
      const total = bets.reduce((a, b) => a + b.stake, 0)
      if (total > this.balance) return { ok: false, message: 'Insufficient balance' }
      // 不接受预约扣款：预约单成交时才扣
      const defer = this.settings.reserveDeduct === 'none'
      const charged = bets.reduce((a, b) => a + (b.reserve && defer ? 0 : b.stake), 0)

      this.balance = Math.round((this.balance - charged) * 100) / 100
      const now = Date.now()
      bets.forEach((b, i) => {
        this.records.unshift({
          id: String(now * 1000 + i).slice(-18).padStart(18, '1'),
          type: b.type,
          oddsFormat: this.settings.oddsFormat,
          legs: b.legs.map((l) => ({ selection: l.label, market: l.marketName, matchName: l.matchName, league: l.league, odds: l.odds, startTime: l.startTime, matchId: l.matchId, selId: l.selId, section: l.section })),
          odds: b.odds,
          stake: b.stake,
          potential: b.potential ?? Math.round(b.stake * b.odds * 100) / 100,
          ...(b.sys ? { sys: b.sys, combos: b.combos, unit: b.unit } : {}),
          status: b.reserve ? 'reserved' : 'confirmed',
          createdAt: now,
          ...(b.reserve ? { expireAt: now + RESERVE_TTL, ...(defer ? { unheld: true } : {}) } : {}),
        })
      })
      const nRes = bets.filter((b) => b.reserve).length
      this.slip = []
      this.slipOpen = false
      this.persist()
      const nBet = bets.length - nRes
      const message = nBet && nRes ? '{n} bet(s) placed, {r} reserve bet(s) placed — fills when odds reach target' : nRes ? '{r} reserve bet(s) placed — fills when odds reach target' : '{n} bet(s) placed'
      return { ok: true, message, params: { n: nBet, r: nRes } }
    },

    // 提前结算估值：按 下注赔率 / 当前赔率 折算，扣 5% 手续费
    cashoutQuote(record) {
      if (record.status !== 'confirmed') return null
      if (!record.legs.every((l) => l.selId && l.matchId != null)) return { ok: false, reason: 'Cash out not available' }
      const ratios = []
      for (const l of record.legs) {
        const res = this.resolveLeg(l, this.now)
        if (res === 'lose' && !record.combos) return { ok: false, reason: 'Cash out not available' }
        if (res != null) {
          ratios.push(legFactor(res, l.odds)) // 已有结果的腿按实际结果计（赢 = 赔率倍数；复式串关中输掉的腿只影响含它的组合）
          continue
        }
        if (isVirtualId(l.matchId)) {
          const m = this.matchById(l.matchId)
          if (!m || this.now >= m.kickoff) return { ok: false, reason: 'Match in progress' }
        }
        const c = this.currentSel(l.matchId, l.selId, true)
        if (!c) return { ok: false, reason: 'Cash out not available' }
        const m = this.matches.find((x) => x.id === Number(l.matchId))
        if (c.closed || c.odds == null || m?.locked) return { ok: false, reason: 'Cash out suspended' }
        ratios.push(l.odds / c.odds)
      }
      // 公允价值：未完场的腿按 下注赔率 / 当前赔率 折算，已完场的腿按结果倍数；复式串关逐组合相加
      const fair = record.combos ? comboValue(record.combos, ratios) * record.unit : record.stake * ratios.reduce((a, b) => a * b, 1)
      if (fair <= 0) return { ok: false, reason: 'Cash out not available' }
      const value = Math.round(Math.min(fair * 0.95, record.potential * 0.98) * 100) / 100
      return { ok: true, value }
    },
    // quoted: 用户确认时看到的金额
    cashout(id, quoted) {
      const r = this.records.find((x) => x.id === id)
      if (!r) return { ok: false, message: 'Bet not found' }
      const q = this.cashoutQuote(r)
      if (!q?.ok) return { ok: false, message: q?.reason || 'Cannot cash out' }
      if (Math.abs(q.value - quoted) >= 0.01 && this.settings.cashout !== 'accept')
        return { ok: false, changed: true, value: q.value, message: 'Cash-out value changed to ¥{value}, please confirm again', params: { value: q.value.toFixed(2) } }
      r.status = 'settled'
      r.result = 'cashout'
      r.payout = q.value
      r.settledAt = Date.now()
      this.balance = Math.round((this.balance + q.value) * 100) / 100
      this.persist()
      return { ok: true, message: 'Cashed out, ¥{value} credited', params: { value: q.value.toFixed(2) } }
    },

    // 预约投注：当前赔率 ≥ 预约赔率时成交；超时或盘口消失则失效退款
    processReservations() {
      const now = Date.now()
      let changed = false
      for (const r of this.records) {
        if (r.status !== 'reserved') continue
        const l = r.legs[0]
        const c = this.currentSel(l.matchId, l.selId)
        // 赛前预约：开赛时仍未成交则失效
        const kick = isEngineId(l.matchId) ? getStatic(l.matchId)?.startTime : null
        const started = kick != null && r.createdAt < kick && now >= kick
        if (!c || now >= r.expireAt || started) {
          r.status = 'reserve_expired'
          r.closedAt = now
          if (r.unheld) this.showToast('Reserve bet expired')
          else {
            this.balance = Math.round((this.balance + r.stake) * 100) / 100
            this.showToast('Reserve bet expired, ¥{amount} refunded', { amount: r.stake.toFixed(2) })
          }
          changed = true
          continue
        }
        if (!c.closed && c.odds != null && c.odds >= r.odds) {
          // 成交时扣款：余额不足则预约失败
          if (r.unheld) {
            if (r.stake > this.balance) {
              r.status = 'reserve_failed'
              r.closedAt = now
              this.showToast('Reserve bet failed: insufficient balance')
              changed = true
              continue
            }
            this.balance = Math.round((this.balance - r.stake) * 100) / 100
            r.unheld = false
          }
          r.status = 'confirmed'
          r.filledAt = now
          r.reserved = true
          this.showToast('Reserve bet filled: {sel} @{odds}', { sel: l.selection, odds: r.odds.toFixed(2) })
          changed = true
        }
      }
      if (changed) this.persist()
    },
    cancelReservation(id) {
      const r = this.records.find((x) => x.id === id)
      if (!r || r.status !== 'reserved') return
      r.status = 'reserve_cancelled'
      r.closedAt = Date.now()
      if (r.unheld) {
        this.persist()
        return this.showToast('Reserve cancelled')
      }
      this.balance = Math.round((this.balance + r.stake) * 100) / 100
      this.persist()
      this.showToast('Reserve cancelled, ¥{amount} refunded', { amount: r.stake.toFixed(2) })
    },

    // 单个投注腿的结果：null = 未出结果
    resolveLeg(l, now) {
      if (!l.selId || l.matchId == null) return 'void' // 旧版模拟数据的注单，赛事已不存在
      if (isVirtualId(l.matchId)) return resolveSelection(l.selId, now)
      if (isEngineId(l.matchId)) return resolve(l.selId, now)
      if (isOutrightId(l.matchId)) return resolveOutright(l.selId, now) // 冠军盘：赛季截止后结算
      return 'void'
    },
    // 注单自动结算：所有投注腿都有结果后派彩
    settleBets() {
      const now = Date.now()
      const done = []
      for (const r of this.records) {
        if (r.status !== 'confirmed') continue
        const results = r.legs.map((l) => this.resolveLeg(l, now))
        if (results.some((x) => x == null)) continue
        let factor = 1
        results.forEach((res, i) => {
          const l = r.legs[i]
          factor *= legFactor(res, l.odds)
          l.result = res
          if (isEngineId(l.matchId)) {
            const fin = resultOf(l.matchId, now)
            const mk = l.selId.split(':')[1]
            const CNT = { chcp: ['Corners', fin.corners], cou: ['Corners', fin.corners], cou1h: ['1st Half Corners', fin.cornersHalf], khcp: ['Bookings', fin.cards], kou: ['Bookings', fin.cards] }
            const sc = CNT[mk] ? CNT[mk][1] : mk.endsWith('1h') ? fin.halfScore : fin.score
            if (sc && CNT[mk]) l.final = `${CNT[mk][0]}：${sc[0]}-${sc[1]}` // 角球 / 罚牌按数量结算
            else if (sc) l.final = `${mk.endsWith('1h') ? 'HT ' : ''}${sc[0]}-${sc[1]}`
          }
          if (isVirtualId(l.matchId)) {
            const event = getVirtualById(l.matchId)
            const half = l.selId.split(':')[1] === '1x21h'
            if (event?.final) l.final = (half ? 'HT ' : '') + (half ? event.halfFinal : event.final).join('-')
            else if (event?.order) l.final = event.order.slice(0,3).map(n => '#' + n).join(' / ')
          }
          if (isOutrightId(l.matchId)) {
            const mk = outrightResult(l.matchId)?.markets.find((x) => x.id === l.selId.split(':')[1])
            if (mk) l.final = `${mk.name}：${mk.teams.join('、')}`
          }
        })
        // 复式串关：逐组合按各腿结果相乘后累加
        const payout = r.combos ? round2(r.unit * comboValue(r.combos, results.map((res, i) => legFactor(res, r.legs[i].odds)))) : round2(r.stake * factor)
        r.status = 'settled'
        r.payout = payout
        r.settledAt = now
        r.result = r.combos
          ? results.every((x) => x === 'void')
            ? 'void'
            : payout === 0
              ? 'lose'
              : payout > r.stake
                ? 'win'
                : payout === r.stake
                  ? 'push'
                  : 'partial'
          : results.length === 1
            ? results[0]
            : results.every((x) => x === 'void')
              ? 'void'
              : factor === 0
                ? 'lose'
                : factor > 1
                  ? 'win'
                  : factor === 1
                    ? 'push'
                    : 'half_lose'
        this.balance = round2(this.balance + payout)
        done.push(r)
      }
      if (!done.length) return
      this.persist()
      const won = done.reduce((a, r) => a + r.payout, 0)
      this.showToast(done.length === 1 ? 'Bet settled, payout ¥{amount}' : '{n} bets settled, payout ¥{amount}', { n: done.length, amount: won.toFixed(2) })
    },

    // 赛程窗口：补充新赛事，移除完场较久的赛事
    refreshSchedule(now) {
      const have = new Set(this.matches.map((m) => m.id))
      for (const id of windowIds(now)) if (!have.has(id)) this.matches.push(reactiveMatch(id, now))
      for (const id of outrightWindowIds(now)) if (!have.has(id)) this.matches.push(makeOutright(id, now))
      const outKeep = new Set(outrightWindowIds(now))
      const pinned = this._pinned || new Map()
      for (const [id, t] of pinned) if (now - t > 30 * 60000) pinned.delete(id)
      const keep = this.matches.filter(
        (m) => pinned.has(m.id) || (m.outright ? outKeep.has(m.id) : !(m.status === 'finished' && now - m.endTime > KEEP_FINISHED)),
      )
      keep.sort((a, b) => (a.outright ? 1 : 0) - (b.outright ? 1 : 0) || a.startTime - b.startTime)
      this.matches = keep
    },

    // 投注单赔率跟随实时报价
    syncSlip() {
      for (const it of this.slip) {
        const c = this.currentSel(it.matchId, it.selId)
        if (!c) continue
        it.closed = c.closed || c.odds == null
        if (c.odds != null && c.odds !== it.odds) {
          it.trend = c.odds > it.odds ? 'up' : 'down'
          it.trendAt = Date.now()
          it.odds = c.odds
          if (it.reserve && it.target <= it.odds) it.target = round2(it.odds + 0.01)
        }
      }
    },

    // 模拟实时推送：赛事进程、比分、滚球赔率全部由引擎按时间推导
    startLiveFeed() {
      if (this._feed) return
      let bucket = 0
      let lastSchedule = Date.now()
      const tick = () => {
        const now = Date.now()
        this.now = now
        const b = Math.floor(now / 3000)
        const reprice = b !== bucket
        bucket = b
        for (const m of this.matches) {
          if (m.outright) updateOutright(m, now)
          else if (isEngineId(m.id) && m.status !== 'finished') updateMatch(m, now, reprice)
        }
        if (now - lastSchedule > 30000) {
          lastSchedule = now
          this.refreshSchedule(now)
        }
        if (reprice) this.syncSlip()
        this.settleBets()
        this.processReservations()
      }
      this._feed = setInterval(tick, 1000)
    },
  },
})
