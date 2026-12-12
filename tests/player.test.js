import test from 'node:test'
import assert from 'node:assert/strict'
import { effectScope, nextTick, ref, shallowRef } from 'vue'
import { useFloatingVideo, useLivePlayback } from '../src/components/useLivePlayback.js'
import { mediaFor } from '../src/fb/media.js'

class TestVideo extends EventTarget {
  paused = true
  src = ''
  canPlayType() { return 'maybe' }
  play() {
    this.paused = false
    this.dispatchEvent(new Event('playing'))
  }
  pause() {
    this.paused = true
    this.dispatchEvent(new Event('pause'))
  }
  removeAttribute(name) { if (name === 'src') this.src = '' }
  load() {}
}

function setup(t, loadHls) {
  const scope = effectScope()
  t.after(() => scope.stop())
  const el = new TestVideo()
  if (loadHls) el.canPlayType = () => ''
  const video = shallowRef(null)
  const src = ref('SD.m3u8')
  const player = scope.run(() => useLivePlayback(video,src,loadHls))
  video.value = el
  return { ...player, el, src, scope }
}

test('only a playing video scrolled past the top floats, with no overlap with fullscreen or PiP', async t => {
  const p = setup(t)
  let notify, observed
  const view = {
    IntersectionObserver:class {
      constructor(callback) { notify = callback }
      observe(el) { observed = el }
      disconnect() { observed = null }
    },
  }
  const slot = shallowRef({ownerDocument:{defaultView:view}})
  const wide = ref(false)
  const floating = p.scope.run(() => useFloatingVideo(slot,p.state,p.inPip,wide))
  await nextTick()
  assert.equal(observed,slot.value)
  async function scroll(bottom,isIntersecting=false) {
    notify([{ boundingClientRect:{bottom}, isIntersecting }])
    await nextTick()
  }
  await scroll(1200)
  assert.equal(floating.value,false)
  await scroll(20,true)
  assert.equal(floating.value,false)
  await scroll(-2)
  assert.equal(floating.value,true)
  p.el.dispatchEvent(new Event('waiting'))
  await nextTick()
  assert.equal(floating.value,true)
  p.togglePlayback()
  await nextTick()
  assert.equal(floating.value,true)
  await scroll(80,true)
  assert.equal(floating.value,false)
  await scroll(-100)
  assert.equal(floating.value,false)
  await p.togglePlayback()
  await nextTick()
  assert.equal(floating.value,true)
  for (const mode of [wide,p.inPip]) {
    mode.value = true
    await nextTick()
    assert.equal(floating.value,false)
    mode.value = false
    await nextTick()
    assert.equal(floating.value,true)
  }
  assert.equal(p.el.src,'SD.m3u8')
  p.el.dispatchEvent(new Event('ended'))
  await nextTick()
  assert.equal(floating.value,false)
  p.scope.stop()
  assert.equal(observed,null)
})

test('scroll fallback tracks the original slot and cleans up on unmount', async t => {
  const p = setup(t)
  const view = new EventTarget()
  let bottom = 200
  let reads = 0
  const slot = shallowRef({ownerDocument:{defaultView:view},getBoundingClientRect() { reads++; return {bottom} }})
  const floating = p.scope.run(() => useFloatingVideo(slot,p.state,p.inPip,ref(false)))
  await nextTick()
  bottom = -1
  view.dispatchEvent(new Event('scroll'))
  await nextTick()
  assert.equal(floating.value,true)
  p.el.dispatchEvent(new Event('error'))
  await nextTick()
  assert.equal(floating.value,false)
  p.scope.stop()
  const before = reads
  view.dispatchEvent(new Event('scroll'))
  view.dispatchEvent(new Event('resize'))
  assert.equal(reads,before)
})

test('native HLS opens muted, handles pause and releases the stream on unmount', async t => {
  const p = setup(t)
  await nextTick()
  assert.equal(p.el.muted,true)
  assert.equal(p.canPip.value,false)
  assert.equal(p.state.value,'playing')
  p.togglePlayback()
  assert.equal(p.state.value,'paused')
  p.toggleMute()
  p.el.dispatchEvent(new Event('volumechange'))
  assert.equal(p.muted.value,false)
  p.src.value = 'HD.m3u8'
  await nextTick()
  assert.equal(p.el.src,'HD.m3u8')
  assert.equal(p.el.muted,false)
  p.scope.stop()
  assert.equal(p.el.src,'')
  assert.equal(p.el.paused,true)
})

test('picture in picture ignores repeated taps, recovers from rejection and closes on disposal', async t => {
  const p = setup(t)
  const doc = p.el.ownerDocument = {
    pictureInPictureEnabled:true,
    async exitPictureInPicture() {
      this.pictureInPictureElement = null
      p.el.dispatchEvent(new Event('leavepictureinpicture'))
    },
  }
  let attempts = 0
  p.el.requestPictureInPicture = async () => {
    if (++attempts === 1) throw new Error('not available')
    doc.pictureInPictureElement = p.el
    p.el.dispatchEvent(new Event('enterpictureinpicture'))
  }
  await nextTick()
  assert.equal(p.canPip.value,true)
  await Promise.all([p.togglePip(),p.togglePip()])
  assert.equal(attempts,1)
  assert.equal(p.pipFailed.value,true)
  assert.equal(p.state.value,'playing')
  await p.togglePip()
  assert.equal(p.inPip.value,true)
  assert.equal(p.pipFailed.value,false)
  await p.togglePip()
  assert.equal(p.inPip.value,false)
  await p.togglePip()
  p.scope.stop()
  assert.equal(doc.pictureInPictureElement,null)
  assert.equal(p.inPip.value,false)
})

test('WebKit presentation mode follows the same video without restarting the stream', async t => {
  const p = setup(t)
  p.el.webkitSupportsPresentationMode = mode => mode === 'picture-in-picture'
  p.el.webkitSetPresentationMode = mode => {
    p.el.webkitPresentationMode = mode
    p.el.dispatchEvent(new Event('webkitpresentationmodechanged'))
  }
  await nextTick()
  assert.equal(p.canPip.value,true)
  await p.togglePip()
  assert.equal(p.inPip.value,true)
  await p.togglePip()
  assert.equal(p.el.webkitPresentationMode,'inline')
  assert.equal(p.state.value,'playing')
  assert.equal(p.el.src,'SD.m3u8')
})

test('blocked autoplay offers manual play, media errors can be retried', async t => {
  const p = setup(t)
  p.el.play = async () => { throw new DOMException('blocked','NotAllowedError') }
  await nextTick()
  assert.equal(p.state.value,'paused')
  delete p.el.play
  await p.togglePlayback()
  assert.equal(p.state.value,'playing')
  p.el.dispatchEvent(new Event('error'))
  assert.equal(p.state.value,'error')
  p.retry()
  await nextTick()
  assert.equal(p.state.value,'playing')
})

test('late HLS modules do not take over a different quality or a closed player', async t => {
  const pending = []
  const engines = []
  class Hls {
    static Events = { ERROR:'error', MANIFEST_PARSED:'ready' }
    static isSupported() { return true }
    constructor() { engines.push(this) }
    on(key,fn) { this[key] = fn }
    attachMedia(el) { this.video = el }
    loadSource(url) { this.url = url }
    destroy() { this.destroyed = true }
  }
  const p = setup(t, () => new Promise(resolve => pending.push(resolve)))
  await nextTick()
  p.src.value = 'HD.m3u8'
  await nextTick()
  pending.forEach(resolve => resolve({default:Hls}))
  await nextTick()
  assert.equal(engines.length,1)
  const [engine] = engines
  assert.equal(engine.url,'HD.m3u8')
  await engine.ready()
  assert.equal(p.state.value,'playing')
  engine.error(null,{fatal:false})
  assert.equal(p.state.value,'playing')
  engine.error(null,{fatal:true,response:{code:403}})
  assert.equal(p.errorCode.value,403)
  assert.equal(engine.destroyed,true)
  assert.equal(p.state.value,'error')
  p.retry()
  await nextTick()
  p.scope.stop()
  pending.at(-1)({default:Hls})
  await nextTick()
  assert.equal(engines.length,1)
})

test('only approved direct URLs use the custom player, embed sources stay separate', () => {
  const sources = mediaFor({
    vs:{have:true,m3u8SD:'https://live.vivo155.com/example.m3u8',m3u8HD:'https://untrusted.example/video.m3u8',web:'https://player.on8on8.com/embed'},
    as:['https://animation.9u9o.com/example'],
  })
  assert.deepEqual(sources.map(s=>s.kind),['video','player','animation'])
})

test('the pitch with bottom tabs reserves its own height independently of source order', () => {
  const pitch = 'https://animation.9u9o.com/animation/index2.html?matchId=21'
  const other = 'https://gsm-widgets.betstream.betgenius.com/widget'
  const sources = mediaFor({as:[other,pitch,pitch]})
  assert.deepEqual(sources.map(s=>s.frameHeight),[undefined,290])
})
