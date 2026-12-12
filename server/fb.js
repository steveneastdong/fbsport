import { createHash } from 'node:crypto'
import { matchPaths, marketTags } from '../src/fb/routes.js'
import { publicContent } from './content.js'
import { orderHistory } from './orders.js'
import { createMediaProxy } from './media.js'
import { hlsPrefix } from '../src/fb/media.js'
import { createProfile } from './profile.js'

export function localClient(headers) {
  return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(headers.host)
    && (!headers.origin || headers.origin === 'http://' + headers.host)
}

const endpoint = 'https://sptapi.server.st-newsports.com/fb/data/api/v2/'
const locales = new Set(['ENG', 'CMN', 'ZHO', 'VIE'])
const tabs = new Set([1, 2, 3, 4, 7])
const dayMs = 86400000
const validId = n => Number.isSafeInteger(n) && n > 0
const count = n => Number.isSafeInteger(n) && n >= 0 ? n : null
const validLeague = l => validId(l?.id) && validId(l.sid) && typeof l.na === 'string' && l.na.trim()
const league = l => ({ id: l.id, sid: l.sid, name: l.na.trim(), count: count(l.mt) })

function listFilters(params, h5) {
  const type = integer(params.type)
  if (!tabs.has(type) || (!h5 && type === 2)) invalid()
  const esports = params.esports === 1 || params.esports === '1'
  const filters = { type, sportTypes: esports ? [2] : [1,2] }
  if (params.sport !== undefined) {
    filters.sportId = integer(params.sport)
    if (filters.sportId > 1999 || esports) invalid()
  }
  if (params.day !== undefined) {
    if (!h5 || type !== 4) invalid()
    const beginTime = integer(params.day)
    const now = Date.now()
    // matchCount returns active dates, which can be months apart.
    if (beginTime % 60000 || beginTime < now - dayMs || beginTime > now + 730 * dayMs) invalid()
    filters.beginTime = beginTime
    filters.endTime = beginTime + dayMs - 1
  }
  return filters
}

// FB signs the exact body bytes. Only integer/string fields are used for these read APIs.
export function signedPost(payload, merchantId, secret, timestamp = Date.now()) {
  const body = JSON.stringify(payload, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v)
  const sign = createHash('md5').update([body, merchantId, timestamp, secret].join('.')).digest('hex')
  return {
    method: 'POST', redirect: 'error', body,
    headers: { 'Content-Type': 'application/json', merchantId, timestamp: String(timestamp), sign },
  }
}

class FeedError extends Error {
  constructor(status, message, code) {
    super(message)
    this.status = status
    this.code = code
  }
}
const invalid = () => { throw new FeedError(400, 'INVALID_QUERY') }
const integer = value => {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return value
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) invalid()
  return Number(value)
}

export async function readParams(req) {
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new FeedError(415, 'JSON_REQUIRED')
  }
  let body
  if ('body' in req) {
    // Vercel's Node helpers may have already consumed the incoming stream.
    try {
      const value = req.body
      body = Buffer.isBuffer(value) || typeof value === 'string' ? value : JSON.stringify(value)
    } catch { invalid() }
    if (!body) invalid()
    if (Buffer.byteLength(body) > 65536) throw new FeedError(413, 'BODY_TOO_LARGE')
  } else {
    const chunks = []
    let bytes = 0
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
      bytes += chunk.length
      if (bytes > 65536) {
        req.resume()
        throw new FeedError(413, 'BODY_TOO_LARGE')
      }
      chunks.push(chunk)
    }
    body = Buffer.concat(chunks)
  }
  let params
  try {
    params = JSON.parse(body)
  } catch {
    invalid()
  }
  if (!params || typeof params !== 'object' || Array.isArray(params)) invalid()
  return params
}

// A test session is issued by an authorized merchant backend. Never accept a URL
// or a token from browser request parameters, or follow redirects with credentials.
function h5Origin(value) {
  // Trust only the exact API origin configured on the server. The provider can
  // return different hostnames for each session, including merchant domains.
  if (!value || !/^https:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}(?::443)?\/?$/i.test(value)) return null
  const url = new URL(value)
  if (/\.(?:localhost|local|internal)$/.test(url.hostname)) return null
  return url.origin
}

export function createGateway(env, transport = fetch, deployment = null) {
  const client = deployment?.authorized ?? localClient
  const mode = env.FB_API_MODE?.trim() || 'data'
  const h5 = mode === 'h5'
  const origin = h5Origin(env.FB_H5_API_ORIGIN?.trim())
  const token = env.FB_H5_TOKEN?.trim()
  const profile = !deployment && h5 && token && origin && createProfile(origin,token)
  const referer = env.FB_H5_MEDIA_REFERER?.trim() ?? 'web'
  const media = h5 && referer ? createMediaProxy(referer,transport, deployment && {
    key: deployment.mediaKey,
    detail: matchId => request(matchPaths.detail, { matchId, languageType:'ENG', oddsType:1 }),
  }) : null
  let sessionRejected = false
  function rejectSession(code) {
    sessionRejected = true
    media?.clear()
    cache.clear()
    throw new FeedError(401, 'H5_AUTH', code)
  }
  const id = env.FB_MERCHANT_ID?.trim()
  const key = env.FB_MERCHANT_API_SECRET?.trim()
  const currency = env.FB_CURRENCY_ID?.trim()
  const cache = new Map()
  let calls = []
  function request(path, payload) {
    if (h5) {
      if (!origin || !token || /[\r\n]/.test(token)) throw new FeedError(503, 'H5_NOT_CONFIGURED')
      if (sessionRejected) throw new FeedError(401, 'H5_AUTH')
    } else {
      if (mode !== 'data' || !id || !key || (currency && !/^[1-9]\d*$/.test(currency))) throw new FeedError(503, 'NOT_CONFIGURED')
      if (currency) payload.currencyId = Number(currency)
    }
    const now = Date.now()
    const cacheKey = path + JSON.stringify(payload)
    for (const [k, item] of cache) if (item.expires <= now) cache.delete(k)
    if (cache.has(cacheKey)) return cache.get(cacheKey).pending
    calls = calls.filter(at => at > now - 60000)
    if (calls.length >= 60) throw new FeedError(429, 'RATE_LIMIT')
    calls.push(now)
    const pending = (async () => {
      const options = h5 ? {
        method: 'POST', redirect: 'error', body: JSON.stringify(payload),
        headers: { 'Content-Type': 'application/json; charset=utf-8', Authorization: token },
      } : signedPost(payload, id, key, now)
      const url = h5 ? origin + path.slice('/api'.length) : endpoint + path
      const response = await transport(url, { ...options, signal: AbortSignal.timeout(8000) })
      if (h5 && [401,403].includes(response.status)) rejectSession(response.status)
      if (!response.ok) throw new FeedError(502, 'FB_HTTP', response.status)
      const result = await response.json()
      if (h5 && [3,4,5004,5005].includes(result?.code)) rejectSession(result.code)
      if (h5 && sessionRejected) throw new FeedError(401, 'H5_AUTH')
      if (result?.code !== 0 || result.success === false) {
        throw new FeedError(502, 'FB_REJECTED', Number.isInteger(result?.code) ? result.code : undefined)
      }
      return result.data
    })()
    if (path === matchPaths.balance || path === matchPaths.orders) return pending
    const ttl = [matchPaths.merchant, matchPaths.dictionary, matchPaths.theme].includes(path) ? 300000
      : [matchPaths.days, matchPaths.headlines, matchPaths.banners].includes(path) || payload.size === 1 ? 60000
      : [matchPaths.list, matchPaths.detail, matchPaths.markets].includes(path) ? 3500 : 10000
    cache.set(cacheKey, { pending, expires: now + ttl })
    pending.catch(() => cache.delete(cacheKey))
    return pending
  }

  async function query(path, params) {
    const languageType = params.lang
    if (!locales.has(languageType)) invalid()
    const current = integer(params.page === undefined ? 1 : params.page)
    if (current > 1000) invalid()
    const size = 50
    const common = { current, size, languageType }
    let data
    if (h5) {
      const content = async extra => publicContent(path, await request(path, { languageType, ...extra }))
      switch (path) {
        case matchPaths.orders:
          return orderHistory(params, current, body => request(path, body), invalid)
        case matchPaths.profile:
          if (!profile) throw new FeedError(503, 'H5_NOT_CONFIGURED')
          if (sessionRejected) throw new FeedError(401, 'H5_AUTH')
          return profile(params.patch, invalid)
        case matchPaths.theme:
        case matchPaths.balance:
        case matchPaths.dictionary:
          return content()
        case matchPaths.banners:
          return content({ platform: 2 })
        case matchPaths.headlines:
          return content({ sportTypes:[1,2] })
        case matchPaths.notices:
          return content({ sportTypes:[1,2], current, size: 15 })
        case matchPaths.recommendations:
          return content({ size: 20, random: false, oddsType: 1 })
        case matchPaths.markets:
          if (typeof params.tag !== 'string' || !Object.hasOwn(marketTags, params.tag)) invalid()
          return content({ matchId: integer(params.id), tag: params.tag, oddsType: 1 })
        case matchPaths.tips:
          return content({ matchIds: [integer(params.id)], onlyOneMarket: false, oddsType: 1 })
      }
    }
    if (path === matchPaths.merchant) {
      if (!h5) return { h5: false }
      const info = await request(path, { languageType })
      if (!info || !Array.isArray(info.sss)) throw new FeedError(502, 'INVALID_DATA')
      return { h5: true, ...(deployment && { devicePreferences:true }), disabled: info.st === 2, timezone: typeof info.tmz === 'string' ? info.tmz : null, sports: info.sss.filter(validId),
        outrights: Array.isArray(info.oss) ? info.oss.filter(validId) : null }
    }
    if (h5 && path === matchPaths.stats) {
      const { type, sportTypes } = listFilters(params, true)
      const stats = await request(path, { languageType, sportTypes, typeForLeagueStat: type, allLeague: false })
      if (!Array.isArray(stats?.sl)) throw new FeedError(502, 'INVALID_DATA')
      return {
        total: count(stats.tc),
        tabs: stats.sl.filter(s => tabs.has(s?.ty)).map(s => ({
          type: s.ty, count: count(s.tc),
          sports: Object.fromEntries((s.ssl ?? []).filter(row => validId(row?.sid)).map(row => [row.sid, count(row.c)])),
        })),
        hot: (stats.hls ?? []).filter(validLeague).map(league),
      }
    }
    if (h5 && path === matchPaths.days) {
      if (params.sport !== undefined) {
        const sportId = integer(params.sport)
        if (sportId > 1999 || params.esports) invalid()
        const days = await request(path, { sportId, days: 30 })
        if (!Array.isArray(days?.dl)) throw new FeedError(502, 'INVALID_DATA')
        const rows = days.dl.filter(d => validId(d?.bt) && count(d.c) !== null)
        return { days: rows.map(d => ({ start: d.bt, count: d.c })) }
      }
      // matchCount is sport-specific. Combined views use seven daily list totals
      // so a gap in one sport's schedule cannot hide other sports on that day.
      const info = await request(matchPaths.merchant, { languageType })
      const time = new Intl.DateTimeFormat('en-GB', { timeZone: info.tmz || 'Etc/GMT+4',
        hourCycle: 'h23', hour: '2-digit', minute: '2-digit' })
      const now = Math.floor(Date.now() / 60000) * 60000
      const [hours, minutes] = time.format(now).split(':').map(Number)
      const today = now - (hours * 60 + minutes) * 60000
      const sportTypes = params.esports === 1 ? [2] : [1,2]
      const totals = await Promise.all(Array.from({length:7}, async (_, index) => {
        const bt = today + (index + 1) * dayMs
        const page = await request(matchPaths.list, { current: 1, size: 1, languageType, type: 4, sportTypes,
          oddsType: 1, orderBy: 0, beginTime: bt, endTime: bt + dayMs - 1 })
        return { start: bt, count: [1,2].includes(page?.totalType) ? null : count(page?.total) }
      }))
      return { days: totals }
    }
    if (h5 && path === matchPaths.leagues) {
      const list = await request(path, { languageType, ...listFilters(params, true) })
      if (!Array.isArray(list)) throw new FeedError(502, 'INVALID_DATA')
      return { leagues: list.filter(validLeague).map(league) }
    }
    if (h5 && path === matchPaths.search) {
      const recommend = typeof params.keyword === 'string' && params.keyword.trim()
      if (!recommend || recommend.length > 80 || /[\x00-\x1f]/.test(recommend)) invalid()
      const list = await request(path, { languageType, recommend, oddsType: 1, orderBy: 0 })
      if (!Array.isArray(list)) throw new FeedError(502, 'INVALID_DATA')
      data = { records: list.slice((current - 1) * size, current * size), total: list.length }
    } else if (path === matchPaths.detail) {
      const matchId = integer(params.id)
      if (h5) {
        const match = await request(path, { matchId, languageType, oddsType: 1 })
        if (match && match.id !== matchId) throw new FeedError(502, 'INVALID_DATA')
        data = { records: match ? [media ? media.detail(match) : match] : [], total: match ? 1 : 0 }
      } else {
        data = await request('match/page', { ...common, matchIds: [matchId], sportTypes: [1,2], oddsType: 1 })
      }
    } else if (path === matchPaths.list) {
      const filters = listFilters(params, h5)
      const orderBy = h5 ? (params.orderBy ?? 1) : 0
      if (orderBy !== 0 && orderBy !== 1) invalid()
      if (params.leagueIds !== undefined) {
        const ids = params.leagueIds
        if (!h5 || !Array.isArray(ids) || !ids.length || ids.length > 4096 || !ids.every(validId)) invalid()
        filters.leagueIds = [...new Set(ids)].sort((a,b) => a-b)
      }
      // The H5 outright feed can return the entire group regardless of requested size.
      const outright = h5 && filters.type === 7
      const page = requested => request(h5 ? path : 'match/page', {
        ...common, current: requested, ...filters, oddsType: 1, orderBy,
      })
      data = await page(outright ? 1 : current)
      if (outright && Array.isArray(data?.records) && data.records.length === data.total) {
        data = { ...data, records: data.records.slice((current - 1) * size, current * size) }
      } else if (outright && current > 1) {
        data = await page(current)
      }
    } else if (path === matchPaths.results) {
      const beginTime = integer(params.start)
      const sportId = integer(params.sport)
      if (sportId > 1999 || beginTime > Date.now() || beginTime < Date.now() - 32 * 86400000) invalid()
      const range = { beginTime, endTime: beginTime + 86400000 - 1 }
      if (h5) {
        data = await request(path, { ...common, sportId, ...range, orderBy: 0, matchType: 2 })
      } else {
        const schedule = await request('match/list', { sportIds: [sportId], ...range })
        if (!Array.isArray(schedule)) throw new FeedError(502, 'INVALID_DATA')
        const finished = schedule.filter(m => m.matchStatus === 0 && m.type !== 1).sort((a,b) => b.openTime - a.openTime)
        const ids = finished.slice((current - 1) * size, current * size).map(m => m.id)
        const scores = ids.length ? await request('matchWithScores/page', { ...common, current: 1, ids }) : {records: []}
        data = { current, size, total: finished.length, records: scores?.records }
      }
    } else invalid()
    if (!Array.isArray(data?.records) || data.records.length > size || !Number.isSafeInteger(data.total) || data.total < 0) {
      throw new FeedError(502, 'INVALID_DATA')
    }
    const approximate = [1, 2].includes(data.totalType)
    return { records: data.records, total: data.total, more: approximate ? data.records.length === size : current * size < data.total }
  }
  async function gateway(req, res, next) {
    const url = new URL(req.url, 'http://localhost')
    if (media && url.pathname.startsWith(hlsPrefix)) {
      res.setHeader('Cache-Control','private, no-store')
      res.setHeader('Cross-Origin-Resource-Policy','same-origin')
      res.setHeader('X-Content-Type-Options','nosniff')
      res.removeHeader('Access-Control-Allow-Origin')
      if (!client(req.headers) || req.headers['sec-fetch-site'] === 'cross-site' || sessionRejected) {
        res.statusCode = 403
        return res.end()
      }
      if (!['GET','HEAD'].includes(req.method)) {
        res.statusCode = 405
        res.setHeader('Allow','GET, HEAD')
        return res.end()
      }
      return media.serve(req,res,url.pathname)
    }
    if (!url.pathname.startsWith('/api/')) return next()
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.removeHeader('Access-Control-Allow-Origin')
    try {
      if (!Object.values(matchPaths).includes(url.pathname)) throw new FeedError(404, 'UNKNOWN_ENDPOINT')
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST')
        throw new FeedError(405, 'METHOD_NOT_ALLOWED')
      }
      if (!client(req.headers)) {
        throw deployment ? new FeedError(401, 'ACCESS_REQUIRED') : new FeedError(403, 'FORBIDDEN')
      }
      if (req.headers['x-h5-client'] !== 'fb') throw new FeedError(403, 'FORBIDDEN')
      const page = await query(url.pathname, await readParams(req))
      res.end(JSON.stringify(page))
    } catch (err) {
      const known = err instanceof FeedError
      res.statusCode = known ? err.status : 502
      res.end(JSON.stringify({ error: known ? err.message : 'UNAVAILABLE', code: known ? err.code : undefined }))
    }
  }
  if (h5) gateway.livePage = params => {
    if (!['list','detail','search','recommendations'].includes(params.kind)) invalid()
    return query(matchPaths[params.kind], params)
  }
  return gateway
}
