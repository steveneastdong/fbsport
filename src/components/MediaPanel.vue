<script setup>
import { ref, computed, watch } from 'vue'
import Icon from './Icon.vue'
import LivePlayer from './LivePlayer.vue'
import animationFrame from './animation-frame.html?raw'

const props = defineProps({sources:Array})
const selected = ref('')
const viewport = ref(null)
const frame = ref(null)
const frameHeight = ref(0)
const frameScale = ref(1)
// A live update may change stream URLs and the order of available lines.
const lines = computed(() => props.sources.map(s => ({
  ...s, key:s.kind === 'animation' ? s.url : s.kind + ':' + s.name,
})))
const source = computed(() => lines.value.find(s => s.key === selected.value))
const groups = computed(() => [
  lines.value.filter(s => s.kind !== 'animation'),
  lines.value.filter(s => s.kind === 'animation'),
].filter(group => group.length))
const external = computed(() => lines.value.find(s => s.kind === 'player'))
const hasVideo = computed(() => lines.value.some(s => s.kind === 'video'))
const otherQuality = computed(() => lines.value.find(s => s.kind === 'video' && s.key !== selected.value))
watch(source, current => { if (!current) selected.value = '' })
// Keep one sandbox per animation across live score updates.
watch(frame, (el, _, cleanup) => {
  if (!el) return
  const box = viewport.value
  const url = source.value.url
  frameHeight.value = source.value.frameHeight || 0
  frameScale.value = 1
  function layout() {
    el.contentWindow?.postMessage({ type:'layout', url, width:box.clientWidth, height:box.clientHeight }, '*')
  }
  function onMessage(event) {
    // The srcdoc has an opaque origin. Only its own window can report dimensions.
    if (event.source !== el.contentWindow || event.origin !== 'null') return
    const { type, height, width } = event.data || {}
    if (type === 'viewport' && Number.isFinite(width) && width > 0) {
      if (width < box.clientWidth) frameScale.value = Math.min(4, (el.clientWidth + 1) / width)
      layout()
    }
    if (type === 'resize' && Number.isFinite(height) && height >= 100 && height <= 1200) {
      frameHeight.value = Math.ceil(height)
    }
  }
  window.addEventListener('message',onMessage)
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(layout) : null
  if (observer) observer.observe(box)
  else window.addEventListener('resize',layout)
  cleanup(() => {
    observer?.disconnect()
    window.removeEventListener('resize',layout)
    window.removeEventListener('message',onMessage)
  })
}, { flush:'post' })
function switchSource(key) {
  selected.value = selected.value === key ? '' : key
}
</script>
<template>
  <section v-if="sources.length" class="card media">
    <div class="day-strip">
      <div class="lines" v-for="group in groups" :key="group[0].kind">
        <button v-for="(s,i) in group" :key="s.key" :class="{on:s.key===selected}" :aria-pressed="s.key===selected" @click="switchSource(s.key)">
          <Icon v-if="s.kind !== 'video'" :name="s.kind === 'animation' ? 'pitch' : 'tv'" :size="15" />
          {{ $t(s.kind === 'player' && hasVideo ? 'External player' : s.name) }}{{ s.kind === 'animation' && group.length > 1 ? ' ' + (i+1) : '' }}
        </button>
      </div>
    </div>
    <template v-if="source">
      <LivePlayer v-if="source.kind==='video'" :src="source.url" :quality="source.name"
        @close="selected=''"
        :can-switch="!!otherQuality" @switch="switchSource(otherQuality.key)"
        :has-external="!!external" @external="switchSource(external.key)" />
      <div v-else-if="source.kind==='animation'" ref="viewport" class="animation"
        :style="frameHeight ? {height:frameHeight+'px'} : undefined">
        <iframe ref="frame" :key="source.key" :srcdoc="animationFrame" sandbox="allow-scripts" :title="$t(source.name)"
          :style="{ width:frameScale*100+'%', height:frameScale*100+'%' }" referrerpolicy="no-referrer" />
      </div>
      <iframe v-else :src="source.url" :title="$t(source.name)"
        sandbox="allow-scripts allow-same-origin" referrerpolicy="no-referrer" allowfullscreen />
    </template>
  </section>
</template>
<style scoped>
.media { margin:8px; overflow:hidden; }
.day-strip, .lines { display:flex; flex-wrap:wrap; gap:5px; }
.lines { flex:1 0 auto; max-width:100%; }
.lines button { display:flex; gap:4px; align-items:center; justify-content:center; padding:8px; min-height:34px; }
iframe, .animation { display:block; border:0; width:100%; aspect-ratio:16/9; }
.animation { position:relative; overflow:hidden; }
.animation iframe { position:absolute; inset:0; }
</style>
