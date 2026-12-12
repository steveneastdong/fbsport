import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { createGateway, readParams } from './fb.js'
import { matchPaths } from '../src/fb/routes.js'
import { hlsPrefix } from '../src/fb/media.js'

const name = '__Host-fbsport'
const lifetime = 12 * 60 * 60
const hash = value => createHash('sha256').update(value).digest()
const routes = new Set(Object.values(matchPaths).filter(path => path !== matchPaths.profile))

function sameOrigin(headers) {
  return !!headers.host && headers.origin === 'https://' + headers.host
}

function fail(res, status, error) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify({error}))
}

export function createDeployment(env, transport = fetch) {
  const password = env.FB_ACCESS_PASSWORD || ''
  const configured = password.length >= 20 && env.FB_API_MODE === 'h5'
  const sign = (host, payload) => createHmac('sha256', password)
    .update('session:' + host + ':' + payload).digest('base64url')

  function authorized(headers) {
    if (!configured || !headers.host || (headers.origin && !sameOrigin(headers))) return false
    const cookie = headers.cookie?.split(/;\s*/).find(item => item.startsWith(name + '='))
    if (!cookie) return false
    const [expires, nonce, signature, ...extra] = cookie.slice(name.length + 1).split('.')
    if (extra.length || !nonce || !signature || !(Number(expires) > Date.now())) return false
    const expected = sign(headers.host, expires + '.' + nonce)
    return timingSafeEqual(hash(signature), hash(expected))
  }

  async function access(req, res) {
    if (req.method !== 'POST') return fail(res, 405, 'METHOD_NOT_ALLOWED')
    if (req.headers['x-h5-client'] !== 'fb') return fail(res, 403, 'FORBIDDEN')
    let body
    try { body = await readParams(req) }
    catch (error) { return fail(res, error.status || 400, 'INVALID_QUERY') }
    let value = ''
    if (body.logout !== true) {
      if (typeof body.password !== 'string' || !timingSafeEqual(hash(body.password), hash(password))) {
        return fail(res, 401, 'ACCESS_REQUIRED')
      }
      const payload = (Date.now() + lifetime * 1000) + '.' + randomBytes(16).toString('base64url')
      value = payload + '.' + sign(req.headers.host, payload)
    }
    res.setHeader('Set-Cookie', name + '=' + value + '; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=' + (value ? lifetime : 0))
    res.statusCode = 204
    res.end()
  }

  const mediaKey = createHmac('sha256', password).update('media:' + env.FB_H5_TOKEN).digest()
  const gateway = createGateway(env, transport, { authorized, mediaKey })
  async function handle(req, res) {
    res.setHeader('Cache-Control', 'private, no-store')
    if (!configured) return fail(res, 503, 'ACCESS_NOT_CONFIGURED')
    const url = new URL(req.url, 'https://localhost')
    // The runtime can expose the original path or the rewritten function URL.
    const path = url.pathname === '/api/gateway'
      ? '/' + (url.searchParams.get('route') || req.query?.route || '') : url.pathname
    if (!path.startsWith(hlsPrefix) && !sameOrigin(req.headers)) return fail(res, 403, 'FORBIDDEN')
    if (path === '/api/access') return access(req, res)
    const missing = () => fail(res, 404, 'UNKNOWN_ENDPOINT')
    if (!routes.has(path) && !path.startsWith(hlsPrefix)) return missing()
    req.url = path
    return gateway(req, res, missing)
  }
  return { handle, livePage:gateway.livePage, authorized }
}
