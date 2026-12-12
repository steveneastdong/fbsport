import { matchPaths } from './routes.js'
import { mediaFor } from './media.js'

export const languages = { en: 'ENG', zh: 'CMN', 'zh-Hant': 'ZHO', vi: 'VIE' }
// Provider IDs are different from the IDs used by the local sports catalogue.
export const sportIds = {
  1:1, 2:3, 3:5, 4:177, 5:178, 6:13, 7:15, 8:47, 9:51, 10:17, 11:8, 12:2, 13:16, 14:78, 15:7,
  16:14, 17:176, 18:6, 19:4, 20:24, 21:10, 22:12, 23:92, 24:95, 25:25, 26:94, 27:100, 28:101,
  29:18, 30:19, 31:20, 33:93, 101:164, 102:165, 103:179, 104:180, 105:169, 106:170, 107:171, 108:172,
  109:193, 110:192, 32:300,
}
const localIds = new Map(Object.entries(sportIds).map(([id,sid]) => [sid, Number(id)]))
// Results and merchant data mode retain the original UTC-4 calendar.
export const dayMs = 86400000
export const dateAt = time => new Date(time - 4 * 3600000).toISOString().slice(0,10)
export const kickoff = time => new Date(time - 4 * 3600000).toISOString().slice(5,16).replace('T', ' ')

const list = value => Array.isArray(value) ? value : []
const label = value => typeof value === 'string' ? value.trim() : ''
export function image(src) {
  try {
    const url = new URL(src)
    const trusted = url.hostname.endsWith('.st-newsports.com') || url.hostname === 's.312977.com'
      || url.hostname === 'newsports-static-image.s3-ap-northeast-1.amazonaws.com'
    return url.protocol === 'https:' && trusted && !url.username && !url.password && !url.port ? url.href : ''
  } catch { return '' }
}

export function markets(row) {
  return list(row.mg).flatMap((group, index) => {
    const lines = list(group?.mks).filter(line => line && [0,1].includes(line.ss))
      .sort((a,b) => (a.mbl ?? 99) - (b.mbl ?? 99))
      .map(line => ({
        id: String(line.id), label: label(line.li), open:line.ss === 1,
        options: list(line.op).filter(Boolean).map((option,index) => ({
          id:line.id + ':' + (option.ty ?? index), type:option.ty,
          name: label(option.nm) || label(option.na) || String(option.ty ?? '—'),
          odds: row.ss === 1 && line.ss === 1 && Number.isFinite(Number(option.od)) && Number(option.od) > 1
            ? Number(option.od) : null,
        })),
      })).filter(line => line.options.length)
    return lines.length ? [{ id: group.gid ?? index, type:group.mty, period:group.pe, name:label(group.nm), tags:list(group.tps), lines }] : []
  })
}

// Scoring periods use different IDs from the running clock dictionary.
function scorePeriods(sid, scores) {
  const periods = []
  function add(pe, type, label) {
    const row = scores.find(s => s.pe === pe && s.tyg === type)
    if (row) periods.push({ label, score:row.sc })
  }
  if (sid === 1) {
    add(1002,5,'1st Half')
    add(1003,5,'2nd Half')
  } else if (sid === 3) {
    for (let i=1; i<=4; i++) add(3004+i,5,'Q' + i)
  } else if (sid === 5 || sid === 13) {
    for (let i=1; i<=5; i++) add(sid*1000+1+i,5556,(sid === 5 ? 'Set ' : 'VSet ') + i)
  }
  return periods
}

export function normalizeEvent(row, kind = 'list') {
  if (!Number.isSafeInteger(row?.id) || !Number.isSafeInteger(row.sid) || !Number.isSafeInteger(row.bt) || row.bt <= 0 || row.bt > 8640000000000000) return null
  if (kind === 'results' ? row.ms !== 0 : ![4,5].includes(row.ms) || (row.ss != null && ![1,2].includes(row.ss))) return null
  const [home, away] = list(row.ts)
  const outright = row.ty === 1 || row.ty === 5
  const league = label(row.lg?.na)
  if (!league || (!outright && (!label(home?.na) || !label(away?.na)))) return null
  const scores = list(row.nsg).filter(s => s && list(s.sc).length === 2 && s.sc.every(Number.isFinite))
  const full = scores.filter(s => s.pe === row.sid * 1000 + 1 || s.pe === row.sid * 1000)
  const scoreOf = type => full.find(s => s.tyg === type)?.sc
  // Tennis and volleyball use 5 for sets won and 5556 for games / points.
  const score = (row.sid === 5 || row.sid === 13 ? scoreOf(5) : undefined)
    ?? scoreOf(5556) ?? scoreOf(5) ?? scoreOf(12) ?? scoreOf(5559)
  const sources = kind === 'results' ? [] : mediaFor(row)
  return {
    video:sources.some(s=>s.kind !== 'animation'), animation:sources.some(s=>s.kind === 'animation'),
    ...(kind === 'detail' && { periods:scorePeriods(row.sid,scores) }),
    sources:kind === 'detail' ? sources : [],
    id: row.id, sportId: localIds.get(row.sid) ?? -1, sid: row.sid, startTime: row.bt,
    league, leagueId: Number.isSafeInteger(row.lg.id) && row.lg.id > 0 ? row.lg.id : null,
    leagueLogo: image(row.lg.lurl), hot: !!row.lg.hot, outright,
    home: outright ? label(row.nm) || league : label(home.na), away: outright ? '' : label(away.na),
    homeLogo: image(home?.lurl), awayLogo: image(away?.lurl),
    status: row.ms === 0 ? 'finished' : row.ms === 5 ? 'live' : 'pre',
    period:row.mc?.pe, open:row.ss === 1,
    tags:kind === 'detail' ? [...list(row.tps), ...list(row.mg).flatMap(g => list(g?.tps))] : list(row.tps),
    clock: Number.isFinite(row.mc?.s) ? row.mc.s : null, score,
    half: scores.find(s => s.pe === 1002 && s.tyg === 5)?.sc,
    corners: scoreOf(6), cards: scoreOf(9), yellows:scoreOf(7), reds:scoreOf(8),
    marketCount:Number.isSafeInteger(row.tms) && row.tms >= 0 ? row.tms : undefined,
    markets: kind === 'results' ? [] : markets(row),
  }
}

export async function readFeed({ kind, ...params }, signal, transport = fetch) {
  if (!Object.hasOwn(matchPaths, kind)) throw new Error('Feed unavailable')
  const response = await transport(matchPaths[kind], {
    method: 'POST', signal, cache: 'no-store',
    headers: { 'X-H5-Client': 'fb', 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  })
  const page = await response.json()
  if (!response.ok || !page || page.error) {
    // The merchant check is the entry point. Clear mounted data on expiry.
    if (page?.error === 'ACCESS_REQUIRED' && kind !== 'merchant' && typeof window !== 'undefined') {
      window.location.reload()
    }
    const messages = new Map([
      ['ACCESS_REQUIRED', 'Access required'],
      ['ACCESS_NOT_CONFIGURED', 'Access unavailable'],
      ['NOT_CONFIGURED', 'FB credentials missing'],
      ['H5_NOT_CONFIGURED', 'H5 session missing'],
      ['H5_AUTH', 'H5 session rejected'],
      ['FB_REJECTED', 'Request rejected by FB'],
    ])
    const err = new Error(messages.get(page?.error) || 'Feed unavailable')
    err.stopPolling = messages.has(page?.error)
    if (Number.isInteger(page?.code)) err.code = page.code
    throw err
  }
  return page
}

export async function readPage(params, signal, transport = fetch) {
  const page = await readFeed(params, signal, transport)
  if (!Array.isArray(page.records)) throw new Error('Feed unavailable')
  const rows = page.records.map(row => normalizeEvent(row, params.kind)).filter(Boolean)
  return { rows, more: page.more, total: page.total }
}

// Today's result pages can contain exclusively scheduled and live games.
// Continue to the first usable page without treating those events as final.
export async function readEventPages(params, signal, pages, append, previous, transport = fetch) {
  const results = params.kind === 'results'
  const resume = results && append
  const all = new Map(resume ? previous.map(row => [row.id, row]) : [])
  const target = append ? pages + 1 : pages
  const start = resume ? target : 1
  const minimum = all.size
  let page = start
  for (;;) {
    const data = await readPage({ ...params, page }, signal, transport)
    signal.throwIfAborted()
    for (const row of data.rows) all.set(row.id, row)
    const skipEmpty = results && all.size === minimum && page < start + 7
    if (!data.more || (page >= target && !skipEmpty)) {
      return { ...data, rows: [...all.values()], page }
    }
    page++
  }
}
