<script setup>
import { computed, inject, onScopeDispose, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useFeed } from './useFeed.js'
import { merchantClock } from './board.js'
import { carouselSlides, currencyName } from './content.js'
import NoticeBar from '../components/NoticeBar.vue'
import BalanceChip from '../components/BalanceChip.vue'
import Icon from '../components/Icon.vue'

const props = defineProps({ lang:String, showBanner:Boolean })
defineEmits(['recommend'])
const router = useRouter()
const clock = merchantClock(inject('merchant').value.timezone)
const { data: headlines } = useFeed(() => ({kind:'headlines', lang:props.lang}), 60000)
const { data: banners } = useFeed(() => props.showBanner && {kind:'banners', lang:props.lang}, 60000)
const { data: matches } = useFeed(() => props.showBanner && {kind:'recommendations', lang:props.lang}, 60000)
const hideBalance = ref(true)
const { data: balance, loading: balanceLoading, error: balanceError, refresh: refreshBalance } = useFeed(() =>
  !hideBalance.value && {kind:'balance',lang:props.lang})
const modal = ref()
const page = ref(0)
const { data: notices, loading, error, refresh } = useFeed(() =>
  page.value && {kind:'notices',lang:props.lang,page:page.value})
const noticeItems = computed(() => headlines.value?.notices.length
  ? headlines.value.notices.map(n => ({ id:n.id, title:n.body || n.title }))
  : [{ id:'all', title:'Announcements' }])
const slide = ref(0)
const slides = computed(() => carouselSlides(banners.value?.banners, matches.value?.records))
const current = computed(() => slides.value[slide.value] || slides.value[0])
const paused = ref(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
function move(n) {
  const count = slides.value.length
  slide.value = count ? (slide.value + n + count) % count : 0
}
let touchX
function swipe(e) {
  const delta = e.changedTouches[0].clientX - touchX
  if (Math.abs(delta) > 40) move(delta > 0 ? -1 : 1)
}
const timer = setInterval(() => {
  if (document.hidden || paused.value || page.value) return
  move(1)
}, 6500)
onScopeDispose(() => clearInterval(timer))
watch(() => props.lang, () => { slide.value = 0 })
watch(slides, list => { if (slide.value >= list.length) slide.value = 0 })
function openNotices() {
  page.value = 1
  modal.value.showModal()
}
</script>

<template>
  <div class="utility">
    <NoticeBar class="ticker" :notices="noticeItems" @open="openNotices" />
    <BalanceChip v-model:hidden="hideBalance" lazy :balance="balance?.amount"
      :currency="balance ? currencyName(balance.currencyId) : ''" :loading="balanceLoading"
      :error="!!balanceError" @refresh="refreshBalance" />
  </div>
  <div v-if="showBanner && current" class="feature" @touchstart="touchX = $event.touches[0].clientX" @touchend="swipe">
    <img v-if="current.image" :src="current.image" referrerpolicy="no-referrer" alt="" />
    <div class="caption">
      <button class="more" @click="$emit('recommend')">{{ $t('For You') }} <Icon name="right" :size="13" /></button>
      <span class="ellipsis">{{ current.league }}</span>
      <span v-if="current.start" class="num">{{ clock(current.start).date }} {{ clock(current.start).time }}</span>
    </div>
    <div class="slide">
      <button v-if="slides.length > 1" :aria-label="$t('Previous')" @click="move(-1)"><Icon name="back" :size="16" /></button>
      <button class="title" :disabled="!current.id" @click="router.push('/match/' + current.id)">{{ current.title }}</button>
      <button v-if="slides.length > 1" :aria-label="$t('Next')" @click="move(1)"><Icon name="right" :size="16" /></button>
    </div>
    <button v-if="slides.length > 1" class="pause num" :aria-label="$t(paused ? 'Play' : 'Pause')" @click="paused = !paused">
      {{ paused ? '▶' : 'Ⅱ' }} &nbsp; {{ slide+1 }} / {{ slides.length }}
    </button>
  </div>
  <dialog ref="modal" :aria-label="$t('Announcements')" @close="page = 0">
    <header class="blue-head">
      <button :aria-label="$t('Close')" @click="modal.close()"><Icon name="back"/></button>
      <b>{{ $t('Announcements') }}</b>
      <button :disabled="loading" :aria-label="$t('Refresh')" @click="refresh"><Icon name="refresh" :size="18"/></button>
    </header>
    <div class="notices" :key="page">
      <p v-if="loading">{{ $t('Loading') }}…</p>
      <p v-else-if="error">{{ $t(error) }}</p>
      <p v-else-if="!notices?.notices.length">{{ $t('No announcements') }}</p>
      <section v-for="item in notices?.notices" :key="item.id">
        <small v-if="item.published">{{ new Date(item.published).toLocaleString() }}</small>
        <b>{{ item.title }}</b>
        <p>{{ item.body }}</p>
      </section>
    </div>
    <footer>
      <button :disabled="page <= 1 || loading" @click="page--">{{ $t('Previous') }}</button>
      {{ page }}
      <button :disabled="!notices?.more || loading" @click="page++">{{ $t('Next') }}</button>
    </footer>
  </dialog>
</template>

<style scoped>
.utility, button, .slide, .caption, footer { display:flex; align-items:center; }
button { gap:5px; justify-content:center; font-size:12px; min-height:34px; }
.utility { padding:0 10px; gap:9px; background:var(--card); color:var(--primary); }
.utility .ticker { margin:0; min-width:0; flex:1; padding:0; }
.utility .chip { color:var(--text); max-width:70%; padding-left:7px; font-size:12px; }
svg { flex:none; }
.feature { position:relative; isolation:isolate; margin:7px 8px; border-radius:12px; overflow:hidden; color:white; background:radial-gradient(ellipse at 85% 130%, #177e98,transparent 64%),linear-gradient(125deg,var(--hero), var(--hero-2)); }
.feature img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; opacity:.45; z-index:-1; }
.caption { padding:0 12px; font-size:11px; gap:9px; }
.caption .num { margin-left:auto; white-space:nowrap; }
.more { flex:none; font-weight:600; }
.more::before { content:''; width:6px; height:6px; border-radius:50%; background:var(--accent); }
.slide button { min-width:32px; }
.title { flex:1; padding:0 6px; font-size:15px; line-height:1.2; font-weight:600; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; height:38px; overflow-wrap:anywhere; }
.pause { margin:0 auto; min-height:25px; font-size:11px; }
dialog[open] { position:fixed; display:flex; flex-direction:column; inset:0; width:min(100%,540px); max-width:100%; margin:auto; padding:0; border:0; background:var(--card); color:var(--text); height:100%; max-height:100%; }
dialog::backdrop { background:#08133466; }
.notices { padding:0 14px; overflow:auto; flex:1; overscroll-behavior:contain; }
section { padding-top:12px; border-bottom:1px solid var(--line); }
small { float:right; color:var(--text-2); }
p { white-space:pre-line; line-height:1.6; overflow-wrap:anywhere; }
footer { justify-content:space-between; border-top:1px solid var(--line); padding:6px 18px calc(6px + var(--safe-bottom)); }
footer button { color:var(--primary); }
footer button:disabled { opacity:.4; }
</style>
