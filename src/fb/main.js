import { createApp, h, KeepAlive, provide, shallowRef, watch, watchEffect } from 'vue'
import { createRouter, createWebHashHistory, RouterView } from 'vue-router'
import i18n, { i18n as state, LOCALES, t } from '../i18n'
import '../styles.css'
import Board from './Board.vue'
import { useMatchDetail } from './useMatchDetail.js'
import { preferences, syncProfile, favorite } from './preferences.js'
import Orders from './Orders.vue'
import { useFeed } from './useFeed.js'
import { languages } from './events.js'
import FeedStatus from '../components/FeedStatus.vue'
import AccessGate from '../components/AccessGate.vue'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/bet', alias: '/', name: 'home', component: Board },
    { path: '/match/:id(\\d+)', name: 'match', component: () => import('../views/MatchDetail.vue') },
    { path: '/results', redirect: '/bet?type=results' },
    { path: '/orders', name: 'orders', component: Orders },
    { path: '/esports', redirect: '/bet?sport=es' },
    { path: '/:pathMatch(.*)*', redirect: '/bet' },
  ],
  scrollBehavior: (to, from, saved) => saved || { top: 0 },
})
watchEffect(() => {
  state.locale = preferences.lang
  document.documentElement.lang = LOCALES.find(l => l.value === state.locale)?.html || 'en'
  document.documentElement.dataset.theme = preferences.dark ? 'dark' : 'light'
  document.title = t('Sports') + ' · FB'
})
const root = {
  setup() {
    provide('boardRows', shallowRef([]))
    provide('matchUi', {
      useMatchDetail,
      get format() { return preferences.format },
      listMarket:'hcp',
      isFavorite: id => preferences.favorites.includes(id),
      toggleFavorite: favorite,
    })
    const lang = languages[preferences.lang]
    const merchant = useFeed(() => ({ kind:'merchant', lang }))
    provide('merchant', merchant.data)
    watch(merchant.data, (config,_,cleanup) => {
      if (config?.h5 && !config.disabled && !config.devicePreferences) cleanup(syncProfile())
    })
    const dictionary = useFeed(() => merchant.data.value?.h5 && !merchant.data.value.disabled &&
      { kind:'dictionary', lang:languages[preferences.lang] })
    provide('dictionary', dictionary.data)
    return () => {
      const config = merchant.data.value
      if (merchant.error.value === 'Access required') return h(AccessGate, { onSuccess:merchant.refresh })
      if (!config || config.disabled) {
        return h(FeedStatus, { loading: merchant.loading.value, onRefresh: merchant.refresh,
          error: config?.disabled ? 'Channel disabled' : merchant.error.value })
      }
      return h(RouterView, null, {
        default: ({ Component }) => h(KeepAlive, { include: 'Board' }, () => Component),
      })
    }
  },
}
createApp(root).use(router).use(i18n).mount('#app')
