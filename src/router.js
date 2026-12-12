import { createRouter, createWebHashHistory } from 'vue-router'
import { useAppStore } from './stores/app'

const routes = [
  { path: '/login', name: 'login', component: () => import('./views/Login.vue') },
  { path: '/', name: 'home', component: () => import('./views/Home.vue') },
  { path: '/search', name: 'search', component: () => import('./views/Search.vue') },
  { path: '/insights', name: 'insights', component: () => import('./views/Insights.vue') },
  { path: '/bet', redirect: '/' },
  { path: '/virtual', name: 'virtual', component: () => import('./views/Virtual.vue') },
  { path: '/esports', name: 'esports', component: () => import('./views/Esports.vue') },
  { path: '/match/:id', name: 'match', component: () => import('./views/MatchDetail.vue') },
  { path: '/records', name: 'records', component: () => import('./views/Records.vue') },
  { path: '/results', name: 'results', component: () => import('./views/Results.vue') },
  { path: '/help', name: 'help', component: () => import('./views/Help.vue') },
  { path: '/help/guide/:id', name: 'guide', component: () => import('./views/Guide.vue') },
  { path: '/simulator', name: 'simulator', component: () => import('./views/Simulator.vue') },
  { path: '/notices', name: 'notices', component: () => import('./views/Notices.vue') },
  { path: '/promo/:id', name: 'promo', component: () => import('./views/Promo.vue') },
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior: (to, from, saved) => saved || { top: 0 },
})

router.beforeEach((to) => {
  const store = useAppStore()
  if (to.name !== 'login' && !store.user) return { name: 'login' }
  if (to.name === 'login' && store.user) return { name: 'home' }
})

export default router
