import { createHash } from 'node:crypto'
import { matchPaths } from '../src/fb/routes.js'

const endpoint = 'https://sptapi.server.st-newsports.com/fb/data/api/v2/'
const locales = new Set(['ENG', 'CMN', 'ZHO', 'VIE'])
const tabs = new Set([1, 3, 4, 7])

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

async function readParams(req) {
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new FeedError(415, 'JSON_REQUIRED')
  }
  const chunks = []
  let bytes = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length
    if (bytes > 4096) {
      req.resume()
      throw new FeedError(413, 'BODY_TOO_LARGE')
    }
    chunks.push(chunk)
  }
  let params
  try {
    params = JSON.parse(Buffer.concat(chunks).toString('utf8'))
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

export function createGateway(env, transport = fetch) {
  const mode = env.FB_API_MODE?.trim() || 'data'
  const h5 = mode === 'h5'
  const origin = h5Origin(env.FB_H5_API_ORIGIN?.trim())
  const token = env.FB_H5_TOKEN?.trim()
  let sessionRejected = false
  function rejectSession(code) {
    sessionRejected = true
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
    cache.set(cacheKey, { pending, expires: now + 10000 })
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
    if (path === matchPaths.detail) {
      const matchId = integer(params.id)
      if (h5) {
        const match = await request(path, { matchId, languageType, oddsType: 1 })
        if (match && match.id !== matchId) throw new FeedError(502, 'INVALID_DATA')
        data = { records: match ? [match] : [], total: match ? 1 : 0 }
      } else {
        data = await request('match/page', { ...common, matchIds: [matchId], sportTypes: [1,2], oddsType: 1 })
      }
    } else if (path === matchPaths.list) {
      const type = integer(params.type)
      if (!tabs.has(type)) invalid()
      const sportId = params.sport === undefined ? null : integer(params.sport)
      if (sportId > 999) invalid()
      const sportTypes = params.esports === 1 || params.esports === '1' ? [2] : [1,2]
      // The H5 outright feed can return the entire group regardless of requested size.
      const outright = h5 && type === 7
      const page = requested => request(h5 ? path : 'match/page', {
        ...common, current: requested, type, sportTypes, oddsType: 1, orderBy: 0, ...(sportId && { sportId }),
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
      if (sportId > 999 || beginTime > Date.now() || beginTime < Date.now() - 32 * 86400000) invalid()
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
  return async function gateway(req, res, next) {
    const url = new URL(req.url, 'http://localhost')
    if (!url.pathname.startsWith('/api/v1/match/')) return next()
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.removeHeader('Access-Control-Allow-Origin')
    try {
      if (!Object.values(matchPaths).includes(url.pathname)) throw new FeedError(404, 'UNKNOWN_ENDPOINT')
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST')
        throw new FeedError(405, 'METHOD_NOT_ALLOWED')
      }
      if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host)
        || req.headers['x-h5-client'] !== 'fb' || (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host)) {
        throw new FeedError(403, 'FORBIDDEN')
      }
      const page = await query(url.pathname, await readParams(req))
      res.end(JSON.stringify(page))
    } catch (err) {
      const known = err instanceof FeedError
      res.statusCode = known ? err.status : 502
      res.end(JSON.stringify({ error: known ? err.message : 'UNAVAILABLE', code: known ? err.code : undefined }))
    }
  }
}
