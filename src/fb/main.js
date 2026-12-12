import { createApp, h, KeepAlive, watchEffect } from 'vue'
import { createRouter, createWebHashHistory, RouterView } from 'vue-router'
import i18n, { i18n as state, LOCALES, t } from '../i18n'
import '../styles.css'
import Board from './Board.vue'
import Detail from './Detail.vue'
import { preferences } from './preferences.js'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/bet', alias: '/', name: 'home', component: Board },
    { path: '/match/:id(\\d+)', name: 'detail', component: Detail },
    { path: '/results', redirect: '/bet?type=results' },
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
const root = () => h(RouterView, null, {
  default: ({ Component }) => h(KeepAlive, { include: 'Board' }, () => Component),
})
createApp(root).use(router).use(i18n).mount('#app')
