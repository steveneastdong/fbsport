<script setup>
import { computed, onBeforeUnmount, onMounted, ref, toRef, watch } from 'vue'
import { useFloatingVideo, useLivePlayback } from './useLivePlayback.js'
import Icon from './Icon.vue'

const props = defineProps({ src:{ type:String, required:true }, quality:String, canSwitch:Boolean, hasExternal:Boolean })
defineEmits(['switch','external','close'])
const slot = ref()
const root = ref()
const video = ref()
const {
  state, muted, errorCode, togglePlayback, toggleMute, retry,
  canPip, inPip, pipFailed, togglePip,
} = useLivePlayback(video, toRef(props,'src'))
const playing = computed(() => state.value === 'playing')
const stopped = computed(() => state.value === 'error' || state.value === 'ended')
const message = computed(() => {
  if (state.value === 'ended') return 'Stream ended'
  if (errorCode.value === 401 || errorCode.value === 403) return 'Stream access denied'
  return 'Stream unavailable'
})
const controls = ref(true)
const fullscreen = ref(false)
const expanded = ref(false)
const wide = computed(() => fullscreen.value || expanded.value)
const floating = useFloatingVideo(slot, state, inPip, wide)
const position = ref()
let drag
let moved = false
function resetPosition() {
  drag = null
  moved = false
  position.value = undefined
}
function startDrag(event) {
  if (!floating.value || !event.isPrimary || event.button !== 0) return
  moved = false
  const rect = root.value.getBoundingClientRect()
  const bounds = slot.value.getBoundingClientRect()
  drag = { id:event.pointerId, x:event.clientX-rect.left, y:event.clientY-rect.top,
    minX:bounds.left, maxX:bounds.right-rect.width, maxY:window.innerHeight-rect.height-12 }
  event.currentTarget.setPointerCapture(event.pointerId)
}
function movePlayer(event) {
  if (!drag || drag.id !== event.pointerId) return
  moved = true
  const x = Math.max(drag.minX, Math.min(event.clientX-drag.x, drag.maxX))
  const y = Math.max(12, Math.min(event.clientY-drag.y, drag.maxY))
  position.value = { left:x+'px', top:y+'px', right:'auto', bottom:'auto' }
}
function backToVideo() {
  slot.value.scrollIntoView({ block:'center', behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
}
watch(floating, resetPosition)
let hideTimer
function showControls() {
  controls.value = true
  clearTimeout(hideTimer)
  if (playing.value) hideTimer = setTimeout(() => { controls.value = false }, 3200)
}
function tapVideo() {
  if (moved) return showControls()
  if (playing.value && controls.value) controls.value = false
  else showControls()
}
watch([state,inPip,pipFailed,floating], showControls)

function syncFullscreen() {
  fullscreen.value = document.fullscreenElement === root.value
  showControls()
}
async function toggleFullscreen() {
  if (expanded.value) expanded.value = false
  else if (fullscreen.value) await document.exitFullscreen().catch(syncFullscreen)
  else {
    try {
      await root.value.requestFullscreen()
    } catch {
      // Some mobile browsers only offer native fullscreen for the video itself.
      expanded.value = true
    }
  }
  showControls()
}
function escape(event) {
  if (event.key === 'Escape') expanded.value = false
}
onMounted(() => {
  window.addEventListener('resize',resetPosition)
  document.addEventListener('fullscreenchange',syncFullscreen)
  document.addEventListener('keydown',escape)
})
onBeforeUnmount(() => {
  clearTimeout(hideTimer)
  window.removeEventListener('resize',resetPosition)
  document.removeEventListener('fullscreenchange',syncFullscreen)
  document.removeEventListener('keydown',escape)
})
</script>

<template>
  <div ref="slot" class="player-slot">
    <div ref="root" class="player" :class="{expanded, floating, hidden:!controls}" :style="floating && position"
      role="group" :aria-label="$t(floating ? 'Floating video' : 'Live video')"
      @pointermove="$event.pointerType === 'mouse' && showControls()" @focusin="showControls" @click="showControls">
      <video ref="video" playsinline :aria-label="$t('Live video')" @click.stop="tapVideo"
        @pointerdown="startDrag" @pointermove="movePlayer" @lostpointercapture="drag=null" />
      <template v-if="floating">
        <button class="restore" :aria-label="$t('Back to video')" @click="backToVideo"><Icon name="double-up" :size="17" /></button>
        <button class="close" :aria-label="$t('Close')" @click="$emit('close')"><Icon name="close" :size="18" /></button>
      </template>
      <div v-if="state === 'loading'" class="center" role="status">
        <i class="spinner" />{{ $t('Loading') }}…
      </div>
      <div v-else-if="stopped" class="center" role="status">
        <span>{{ $t(message) }} <small v-if="errorCode">(HTTP {{ errorCode }})</small></span>
        <div class="actions">
          <button class="retry" @click="retry"><Icon name="refresh" :size="16" />{{ $t('Retry') }}</button>
          <button v-if="hasExternal" @click="$emit('external')">{{ $t('External player') }}</button>
        </div>
      </div>
      <button v-else class="toggle" :aria-label="$t(playing ? 'Pause' : 'Play')" @click="togglePlayback">
        <Icon :name="playing ? 'pause' : 'play'" :size="playing ? 30 : 46" />
      </button>
      <span v-if="pipFailed && controls" class="notice" role="status">{{ $t('Picture in picture unavailable') }}</span>

      <div class="bar">
        <span v-if="playing" class="live">{{ $t('Live') }}</span>
        <span class="space" />
        <button v-if="canSwitch && !floating" class="quality" :aria-label="$t('Switch quality') + ' · ' + quality" @click="$emit('switch')">{{ quality }}</button>
        <span v-else-if="!floating" class="quality">{{ quality }}</span>
        <button v-if="canPip && !stopped && !floating" :aria-label="$t(inPip ? 'Exit picture in picture' : 'Picture in picture')" :aria-pressed="inPip" @click="togglePip">
          <Icon name="pip" />
        </button>
        <button :aria-label="$t(muted ? 'Unmute' : 'Mute')" @click="toggleMute">
          <Icon :name="muted ? 'muted' : 'speaker'" />
        </button>
        <button v-if="!floating" :aria-label="$t(wide ? 'Exit fullscreen' : 'Fullscreen')" @click="toggleFullscreen">
          <Icon :name="wide ? 'shrink' : 'fullscreen'" />
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.player-slot { width:100%; aspect-ratio:16/9; }
.player { position:relative; isolation:isolate; aspect-ratio:16/9; background:#080e1c; color:#fff; font-size:13px; }
.player:fullscreen, .expanded { width:100%; height:100%; aspect-ratio:auto; }
.expanded { position:fixed; inset:0; z-index:100; overscroll-behavior:contain; touch-action:none; }
video { display:block; width:100%; height:100%; object-fit:contain; }
button { display:inline-flex; justify-content:center; align-items:center; min-width:42px; min-height:44px; }
button:focus-visible { outline:2px solid white; outline-offset:-3px; }
.toggle { position:absolute; inset:0; margin:auto; width:52px; height:52px; border-radius:50%; background:#0007; transition:opacity .2s; }
.notice { position:absolute; top:10px; left:50%; transform:translateX(-50%); padding:5px 10px; border-radius:6px; background:#000a; white-space:nowrap; }
.center { position:absolute; inset:0 0 44px; display:flex; flex-direction:column; justify-content:center; align-items:center; gap:9px; padding:0 12px; text-align:center; background:linear-gradient(#101c3388,transparent); }
.spinner { width:27px; height:27px; border:3px solid #ffffff45; border-top-color:white; border-radius:50%; animation:spin .9s linear infinite; }
@keyframes spin { to { transform:rotate(360deg); } }
.actions { display:flex; align-items:center; gap:8px; }
.actions button { background:#ffffff20; gap:5px; padding:0 11px; border-radius:18px; min-height:34px; }
.actions .retry { background:var(--primary); }
.bar { position:absolute; inset:auto 0 0; padding:12px 6px 2px; display:flex; align-items:center; background:linear-gradient(transparent,#000c); transition:opacity .2s; }
.hidden:not(:has(:focus-visible)) :is(.toggle,.bar) { opacity:0; pointer-events:none; }
.player:fullscreen .bar, .expanded .bar { padding:16px max(10px,env(safe-area-inset-right)) max(4px,env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left)); }
.live { display:flex; align-items:center; gap:6px; margin-left:9px; font-size:12px; font-weight:600; }
.live::before { content:''; background:#ff4c58; width:7px; height:7px; border-radius:50%; }
.space { flex:1; }
.quality { font-weight:700; font-size:12px; letter-spacing:.04em; }
button.quality { text-decoration:underline; text-underline-offset:4px; }
.floating {
  position:fixed; z-index:24; right:max(12px, calc((100% - 540px) / 2 + 12px), env(safe-area-inset-right));
  bottom:calc(16px + var(--safe-bottom, 0px)); width:min(clamp(180px, 50vw, 240px), 85vw, 70vh);
  border-radius:12px; overflow:hidden; box-shadow:0 4px 18px #06122c52, 0 0 0 1px #fff5;
}
.floating video { cursor:grab; touch-action:none; }
.floating video:active { cursor:grabbing; }
.floating .toggle { width:40px; height:40px; min-height:40px; min-width:40px; }
.floating .bar { padding:0 0 0 2px; pointer-events:none; }
.floating:not(.hidden) .bar button, .floating .bar button:focus-visible { pointer-events:auto; }
.floating .center { inset:0; pointer-events:none; }
.floating .close, .floating .restore {
  position:absolute; top:0; z-index:1; min-width:40px; min-height:40px;
  background:radial-gradient(circle,#0009 0 47%,transparent 50%);
}
.restore { left:0; }
.close { right:0; }
</style>
