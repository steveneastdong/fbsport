export const hlsPrefix = '/media/hls/'
const localPlaylist = /^\/media\/hls\/(?:\d{1,16}\.m3u8(?:SD|HD)\.)?[\w-]{24}\.m3u8$/
const hosts = {
  video:['live.vivo155.com'],
  player:['player.on8on8.com'],
  animation:['animation.9u9o.com','gsm-widgets.betstream.betgenius.com'],
}
function firstTrusted(value,kind) {
  for (const candidate of [value].flat()) {
    if (typeof candidate !== 'string') continue
    try {
      const url = new URL(candidate)
      if (url.protocol === 'https:' && !url.username && !url.password && !url.port && hosts[kind].includes(url.hostname)) return url.href
    } catch { /* Ignore missing or malformed provider links. */ }
  }
  return ''
}

export const trustedVideo = value => firstTrusted(value,'video')
export const trustedPlayer = value => firstTrusted(value,'player')

export function mediaFor(row) {
  const stream = row.vs ?? row.vd
  const sources = []
  if (stream?.have) {
    for (const [field,name,kind] of [['m3u8SD','SD','video'],['m3u8HD','HD','video'],['web','Live video','player']]) {
      const value = stream[field]
      const url = kind === 'video' && typeof value === 'string' && localPlaylist.test(value)
        ? value : firstTrusted(value,kind)
      if (url) sources.push({kind,name,url})
    }
  }
  const animations = (Array.isArray(row.as) ? row.as : []).map(a=>firstTrusted(a,'animation')).filter(Boolean)
  for (const url of new Set(animations)) {
    const source = {kind:'animation', name:'Animation', url}
    // The live pitch and its tab bar have a content height independent of video ratios.
    if (new URL(url).hostname === 'animation.9u9o.com') source.frameHeight = 290
    sources.push(source)
  }
  return sources
}
