<script setup>
import { onMounted, provide, watchEffect } from 'vue'
import { i18n, LOCALES, t } from './i18n'
import { useAppStore } from './stores/app'
import { useMatchDetail } from './mock/useMatchDetail'
import BetSlip from './components/BetSlip.vue'
import NoticePopup from './components/NoticePopup.vue'

const store = useAppStore()
provide('matchUi', {
  useMatchDetail,
  get format() { return store.settings.oddsFormat },
  get listMarket() { return store.settings.listMarket },
  isFavorite: id => store.favorites.includes(id),
  toggleFavorite: id => store.toggleFavorite(id),
  selected: id => store.slipIds.has(id),
  select: (matchId, id) => store.toggleSelection(matchId, id),
  trend: sel => sel?.trend && store.now - sel.trendAt < 3000 ? sel.trend : '',
})
const mq = window.matchMedia('(prefers-color-scheme: dark)')

function applyTheme() {
  const t = store.settings.theme
  const dark = t === 'dark' || (t === 'system' && mq.matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
}
watchEffect(applyTheme)
watchEffect(() => (document.documentElement.dataset.rise = store.settings.rise))
// 语言：同步到 i18n 与 <html lang>
watchEffect(() => {
  i18n.locale = store.settings.lang
  document.documentElement.lang = LOCALES.find((l) => l.value === store.settings.lang)?.html || 'en'
  document.title = t('StarSpeed Sports')
})
mq.addEventListener('change', applyTheme)

onMounted(() => store.startLiveFeed())
</script>

<template>
  <router-view v-slot="{ Component }">
    <keep-alive include="Home,Search,Results,Esports,Insights">
      <component :is="Component" />
    </keep-alive>
  </router-view>
  <BetSlip v-if="store.user" />
  <NoticePopup v-if="store.user && $route.name !== 'login'" />
  <transition name="fade">
    <div v-if="store.toast" class="toast">{{ $t(store.toast.key ?? store.toast, store.toast.params) }}</div>
  </transition>
</template>

<style>
.toast {
  position: fixed;
  left: 50%;
  top: 45%;
  transform: translate(-50%, -50%);
  background: rgba(0, 0, 0, 0.78);
  color: #fff;
  padding: 10px 18px;
  border-radius: 8px;
  z-index: 100;
  font-size: 14px;
  max-width: 80vw;
  text-align: center;
}
</style>
