import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { hlsPrefix, trustedPlayer, trustedVideo } from '../src/fb/media.js'

const maxPlaylist = 1024 * 1024
const ttl = 15 * 60 * 1000

function pageReferer(value) {
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.username || url.password) throw Error('Invalid FB_H5_MEDIA_REFERER')
  url.hash = ''
  return url.href
}

async function playlistText(response) {
  let size = 0
  const chunks = []
  for await (const chunk of response.body) {
    size += chunk.length
    if (size > maxPlaylist) throw Error('Playlist too large')
    chunks.push(chunk)
  }
  const text = Buffer.concat(chunks).toString('utf8').replace(/^\uFEFF/, '')
  if (!text.startsWith('#EXTM3U')) throw Error('Invalid playlist')
  return text
}

// Resolve all child URLs against the playlist that declared them, including
// nested playlists, initialization fragments and quoted URI attributes.
function rewrite(text, base, register) {
  let variant = false
  function child(value, isPlaylist) {
    const url = new URL(value,base)
    if (!trustedVideo(url.href)) throw Error('Untrusted media host')
    return register(url.href, isPlaylist || /\.m3u8$/i.test(url.pathname))
  }
  return text.split(/\r?\n/).map(raw => {
    const line = raw.trim()
    if (!line) return ''
    if (line.startsWith('#')) {
      if (line.startsWith('#EXT-X-STREAM-INF:')) variant = true
      const playlist = /^#EXT-X-(MEDIA|I-FRAME-STREAM-INF|RENDITION-REPORT):/.test(line)
      return line.replace(/\bURI="([^"]+)"/g, (_,uri) => 'URI="' + child(uri,playlist) + '"')
    }
    const path = child(line,variant)
    variant = false
    return path
  }).join('\n')
}

// A manifest and its children can reach different instances. Only the server
// issues these links, and the player never needs a provider URL or signature.
function sealChild(key, url, playlist, referer) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const expires = Date.now() + (playlist ? 12 * 3600000 : ttl)
  const data = cipher.update(JSON.stringify({url,playlist,referer,expires}))
  const token = Buffer.concat([iv, data, cipher.final(), cipher.getAuthTag()])
  return hlsPrefix + token.toString('base64url') + (playlist ? '.m3u8' : '.bin')
}

function openChild(key, file) {
  if (file.length > 4096 || !/^[\w-]+\.(m3u8|bin)$/.test(file)) return
  try {
    const token = Buffer.from(file.split('.')[0], 'base64url')
    const decipher = createDecipheriv('aes-256-gcm', key, token.subarray(0,12))
    decipher.setAuthTag(token.subarray(-16))
    const data = Buffer.concat([decipher.update(token.subarray(12,-16)), decipher.final()])
    const entry = JSON.parse(data.toString())
    if (trustedVideo(entry.url) && entry.playlist === file.endsWith('.m3u8')) return entry
  } catch { /* Invalid ciphertext is a missing resource. */ }
}

export function createMediaProxy(value, transport = fetch, deployment = null) {
  const fixedReferer = value === 'web' ? '' : pageReferer(value)
  const secret = deployment?.key ?? randomBytes(32)
  const entries = new Map()
  function master(id, field) {
    const label = id + '.' + field
    const sig = createHmac('sha256', secret).update(label).digest('base64url').slice(0,24)
    return hlsPrefix + label + '.' + sig + '.m3u8'
  }
  // The browser receives opaque paths, never the ability to supply an upstream URL.
  function register(url, playlist, referer, matchId, field) {
    if (deployment && !field) return sealChild(secret, url, playlist, referer)
    let path
    if (deployment) path = master(matchId,field)
    else {
      // A segment may be shared by streams with different playback pages.
      const identity = field ? matchId + ':' + field : url
      const id = createHmac('sha256',secret).update(referer).update('\0').update(identity).digest('base64url').slice(0,24)
      path = hlsPrefix + id + (playlist ? '.m3u8' : '.bin')
    }
    entries.delete(path)
    entries.set(path,{ url, playlist, referer, expires:Date.now()+ttl })
    if (entries.size > 4096) entries.delete(entries.keys().next().value)
    return path
  }
  function detail(match) {
    const key = match.vs ? 'vs' : 'vd'
    if (!match[key]?.have) return match
    const stream = { ...match[key] }
    // Match the Flutter player's origin-only Referer. Never send page parameters.
    const web = trustedPlayer(stream.web)
    const referer = fixedReferer || (web && new URL(web).origin + '/')
    if (!referer) return match
    for (const field of ['m3u8SD','m3u8HD']) {
      const url = trustedVideo(stream[field])
      if (url) stream[field] = register(url,true,referer,match.id,field)
    }
    return { ...match, [key]:stream }
  }
  async function serve(req,res,path) {
    let entry = entries.get(path)
    if (deployment && (!entry || entry.expires <= Date.now())) {
      const file = path.slice(hlsPrefix.length)
      const root = /^([1-9]\d{0,15})\.(m3u8SD|m3u8HD)\.[\w-]{24}\.m3u8$/.exec(file)
      if (root && Number.isSafeInteger(+root[1]) && master(root[1],root[2]) === path) {
        try {
          const match = await deployment.detail(+root[1])
          if (match?.id === +root[1]) detail(match)
          entry = entries.get(path)
        } catch {
          res.statusCode = 502
          return res.end()
        }
      } else entry = openChild(secret,file)
    }
    if (!entry || entry.expires <= Date.now()) {
      res.statusCode = 404
      return res.end()
    }
    // Keep the selected variant alive when the player fetches its master only once.
    if (!deployment) {
      entry.expires = Date.now() + ttl
      entries.delete(path)
      entries.set(path,entry)
    }
    const headers = { Referer:entry.referer, 'Accept-Encoding':'identity' }
    const range = req.headers.range
    if (!entry.playlist && range) {
      if (!/^bytes=(?:\d+-\d*|-\d+)$/.test(range)) {
        res.statusCode = 416
        return res.end()
      }
      headers.Range = range
    }
    const controller = new AbortController()
    res.once('close', () => controller.abort())
    try {
      const response = await transport(entry.url, {
        method:req.method, headers, redirect:'error',
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]),
      })
      if (!response.ok) {
        res.statusCode = response.status >= 400 ? response.status : 502
        await response.body?.cancel()
        return res.end()
      }
      const type = response.headers.get('content-type') || ''
      const playlist = entry.playlist || /mpegurl/i.test(type)
      res.statusCode = response.status
      res.setHeader('Content-Type', playlist ? 'application/vnd.apple.mpegurl' :
        /^(video|audio)\//i.test(type) ? type : 'application/octet-stream')
      if (!playlist) {
        for (const key of ['accept-ranges','content-range','content-length']) {
          const val = response.headers.get(key)
          if (val && !response.headers.has('content-encoding')) res.setHeader(key,val)
        }
      }
      if (req.method === 'HEAD') return res.end()
      if (playlist) {
        const child = (url,isPlaylist) => register(url,isPlaylist,entry.referer)
        return res.end(rewrite(await playlistText(response),entry.url,child))
      }
      await pipeline(Readable.fromWeb(response.body),res)
    } catch {
      if (res.destroyed) return
      if (res.headersSent) return res.destroy()
      res.statusCode = 502
      res.end()
    }
  }
  return { detail, serve, clear:() => entries.clear() }
}
