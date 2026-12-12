import { ref, watch } from 'vue'

// Observe the in-flow space, never the video that moves in and out of it.
export function useFloatingVideo(slot, state, inPip, wide) {
  const above = ref(false)
  const floating = ref(false)
  watch(slot, (el, _, cleanup) => {
    above.value = false
    if (!el) return
    const view = el.ownerDocument.defaultView
    if (!view.IntersectionObserver) {
      const check = () => { above.value = el.getBoundingClientRect().bottom <= 0 }
      check()
      view.addEventListener('scroll', check, { passive:true })
      view.addEventListener('resize', check)
      cleanup(() => {
        view.removeEventListener('scroll', check)
        view.removeEventListener('resize', check)
      })
      return
    }
    const observer = new view.IntersectionObserver(entries => {
      const entry = entries.at(-1)
      above.value = !entry.isIntersecting && entry.boundingClientRect.bottom <= 0
    })
    observer.observe(el)
    cleanup(() => observer.disconnect())
  }, { immediate:true, flush:'post' })
  watch([above,state,inPip,wide], () => {
    // Keep a visible mini player during buffering or a pause initiated in it.
    if (!above.value || inPip.value || wide.value || ['error','ended'].includes(state.value)) {
      floating.value = false
    } else if (state.value === 'playing') {
      floating.value = true
    }
  }, { immediate:true })
  return floating
}

// Only the selected direct stream owns a media element and a loader.
export function useLivePlayback(video, src, loadHls = () => import('hls.js/light')) {
  const state = ref('loading')
  const muted = ref(true)
  const errorCode = ref(null)
  const canPip = ref(false)
  const inPip = ref(false)
  const pipFailed = ref(false)
  const revision = ref(0)
  let toggle, togglePip
  watch([video, src, revision], ([el, url], _, cleanup) => {
    if (!el || !url) return
    let disposed = false
    let hls
    let timeout
    let changingPip = false
    const doc = el.ownerDocument
    const standardPip = doc?.pictureInPictureEnabled && typeof el.requestPictureInPicture === 'function'
    function syncPip() {
      canPip.value = !el.disablePictureInPicture && Boolean(standardPip ||
        (el.webkitSetPresentationMode && el.webkitSupportsPresentationMode?.('picture-in-picture')))
      inPip.value = standardPip ? doc.pictureInPictureElement === el : el.webkitPresentationMode === 'picture-in-picture'
      pipFailed.value = false
    }
    togglePip = async () => {
      if (disposed || changingPip || !canPip.value) return
      changingPip = true
      try {
        if (!standardPip) el.webkitSetPresentationMode(inPip.value ? 'inline' : 'picture-in-picture')
        else if (doc.pictureInPictureElement === el) await doc.exitPictureInPicture()
        else await el.requestPictureInPicture()
      } catch {
        if (!disposed) pipFailed.value = true
      } finally {
        changingPip = false
      }
    }
    const listeners = {
      playing: () => { syncPip(); setState('playing') },
      enterpictureinpicture: syncPip,
      leavepictureinpicture: syncPip,
      webkitpresentationmodechanged: syncPip,
      waiting: () => { if (!el.paused) setState('loading') },
      pause: () => setState('paused'),
      ended: () => setState('ended'),
      volumechange: () => { muted.value = el.muted },
      error: fail,
    }
    function setState(next) {
      clearTimeout(timeout)
      state.value = next
      if (next === 'loading') timeout = setTimeout(fail, 20000)
    }
    function dispose() {
      if (disposed) return
      disposed = true
      clearTimeout(timeout)
      for (const [event, fn] of Object.entries(listeners)) el.removeEventListener(event, fn)
      if (doc?.pictureInPictureElement === el) doc.exitPictureInPicture().catch(() => {})
      canPip.value = inPip.value = pipFailed.value = false
      hls?.destroy()
      el.pause()
      el.removeAttribute('src')
      el.load()
    }
    function fail(code) {
      if (disposed) return
      errorCode.value = Number.isInteger(code) && code >= 400 && code < 600 ? code : null
      dispose()
      state.value = 'error'
    }
    async function play() {
      if (disposed) return
      setState('loading')
      try {
        await el.play()
      } catch (err) {
        if (disposed || err.name === 'AbortError') return
        if (err.name === 'NotAllowedError') setState('paused')
        else fail()
      }
    }
    async function connect() {
      errorCode.value = null
      setState('loading')
      el.muted = muted.value
      if (el.canPlayType('application/vnd.apple.mpegurl')) {
        el.src = url
        return play()
      }
      const { default:Hls } = await loadHls()
      if (disposed) return
      if (!Hls.isSupported()) return fail()
      hls = new Hls({ maxBufferLength:15 })
      hls.on(Hls.Events.ERROR, (_,data) => { if (data.fatal) fail(data.response?.code) })
      hls.on(Hls.Events.MANIFEST_PARSED, play)
      hls.attachMedia(el)
      hls.loadSource(url)
    }
    for (const [event, fn] of Object.entries(listeners)) el.addEventListener(event, fn)
    cleanup(dispose)
    toggle = () => el.paused ? play() : el.pause()
    connect().catch(fail)
  }, { flush:'post' })

  return {
    state, muted, errorCode, canPip, inPip, pipFailed,
    togglePip: () => togglePip?.(),
    togglePlayback: () => toggle?.(),
    toggleMute: () => { if (video.value) video.value.muted = !video.value.muted },
    retry: () => revision.value++,
  }
}
