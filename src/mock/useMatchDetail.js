import { computed, defineAsyncComponent, watch } from 'vue'
import { useAppStore } from '../stores/app'
import { formatTime } from '../utils/odds'
import { getStatic, trackerSupported } from './engine'

const LiveTracker = defineAsyncComponent(() => import('../components/LiveTracker.vue'))

export function useMatchDetail(route, tab) {
  const store = useAppStore()
  watch(() => route.params.id, id => store.ensureMatch(id), { immediate:true })
  const match = computed(() => store.matchById(route.params.id))
  const tracker = computed(() => {
    const m = match.value
    if (!m || m.outright || m.status === 'pre' || !trackerSupported(getStatic(m.id))) return null
    return { component:LiveTracker, props:{ match:m, statsOnly:m.status === 'finished' } }
  })

  const TABS = [
    { key: 'all', label: 'All' },
    { key: 'hot', label: 'Popular' },
    { key: 'hcpou', label: 'Handicap & O/U' },
    { key: 'cs', label: 'Correct Score' },
    { key: 'goals', label: 'Goals' },
    { key: 'half', label: 'Half' },
    { key: 'corners', label: 'Corners' },
    { key: 'cards', label: 'Bookings' },
    { key: 'other', label: 'Other' },
  ]
  // 「让球/大小」标签按项目取让球盘名（篮球让分、网球让局）
  const hcpTabLabel = computed(() => {
    const name = (match.value?.markets.find((m) => m.id === 'hcpset') || match.value?.markets.find((m) => m.id === 'hcp'))?.name
    if (!name && match.value?.markets.some(m => m.id === 'hcpmap')) return 'Map Handicap'
    if (!name) return 'O/U' // 没有让球类盘口（如格斗）时只有大小
    return name !== 'Handicap' ? `${name} & O/U` : 'Handicap & O/U'
  })
  const siblings = computed(() => match.value && !match.value.outright
    ? store.matches.filter(m => !m.outright && m.sportId === match.value.sportId && m.league === match.value.league
      && (m.id === match.value.id || m.status !== 'finished')).sort((a,b) => a.startTime - b.startTime)
    : [])
  function inTab(key, list) {
    if (key === 'hot') return list.filter((m) => ['hcpset', 'hcp', 'ou', '1x2', 'ml'].includes(m.id))
    if (key === 'hcpou') return list.filter((m) => !m.cat && (m.group === 'hcp' || m.group === 'ou'))
    if (key === 'corners' || key === 'cards' || key === 'goals' || key === 'half') return list.filter((m) => m.cat === key)
    if (key === 'cs') return list.filter((m) => m.group === 'cs')
    if (key === 'other') return list.filter((m) => !m.cat && (m.group === 'other' || m.group === 'win'))
    return list
  }
  const tabs = computed(() => match.value ? TABS
    .filter(t => t.key === 'all' || inTab(t.key,match.value.markets).length)
    .map(t => t.key === 'hcpou' ? { ...t, label:hcpTabLabel.value } : t) : [])
  const markets = computed(() => inTab(tab.value,match.value?.markets || []))
  return {
    match, siblings, tabs, markets, tracker, formatStart:formatTime,
    now:computed(() => store.now), recordsPath:'/records',
  }
}
