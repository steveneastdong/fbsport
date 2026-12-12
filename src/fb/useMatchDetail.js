import { computed, inject } from 'vue'
import { t } from '../i18n'
import { formatClock } from '../utils/odds'
import { languages, normalizeEvent } from './events.js'
import { preferences } from './preferences.js'
import { merchantClock } from './board.js'
import { detailMarket, detailTabs, leagueMatches } from './detail.js'
import { useFeed } from './useFeed.js'
import { useEvents } from './useEvents.js'
import MarketPanel from './MarketPanel.vue'
import MediaPanel from '../components/MediaPanel.vue'

export function useMatchDetail(route, tab, switching) {
  const board = inject('boardRows')
  const merchant = inject('merchant').value
  const dictionary = inject('dictionary')
  const clock = merchantClock(merchant.timezone)
  function formatStart(time) {
    const { date, time:localTime, zone } = clock(time)
    return date + ' ' + localTime + ' · ' + zone
  }
  const query = computed(() => route.name === 'match' && {
    kind:'detail', id:route.params.id, lang:languages[preferences.lang],
  })
  const { rows, loading, error, code, updated, reload, streaming, notices } = useEvents(query)
  const feed = computed(() => ({
    loading:loading.value, error:error.value, code:code.value, updated:updated.value,
    streaming:streaming.value, notices:notices.value, onRefresh:() => reload(),
  }))
  const event = computed(() => rows.value.find(row => String(row.id) === route.params.id))
  const match = computed(() => {
    const m = event.value
    if (!m) return null
    return {
      ...m, locked:!m.open, period:dictionary.value?.periods[m.period] || t('In-Play'),
      clockLabel:m.clock == null ? '' : formatClock(m.clock),
      section:m.sportId >= 101 && m.sportId <= 110 ? 'esports' : 'sports',
    }
  })
  const cached = computed(() => leagueMatches(event.value,board.value))
  // Direct links have no board snapshot. Refresh the menu on demand without
  // replacing the current match or its live prices with list data.
  const { data:league } = useFeed(() => {
    const m = event.value
    if (!merchant.h5 || !m?.leagueId || m.outright || (!switching.value && cached.value.length > 1)) return
    const type = m.status === 'live' ? 1 : clock(m.startTime).date === clock(Date.now()).date ? 3 : 4
    return { kind:'list', type, sport:m.sid, leagueIds:[m.leagueId], lang:languages[preferences.lang] }
  })
  const siblings = computed(() => {
    if (!league.value?.records?.length) return cached.value
    const rows = league.value.records.map(row => normalizeEvent(row)).filter(Boolean)
    return leagueMatches(event.value,rows)
  })
  const tabs = computed(() => event.value ? detailTabs(event.value,merchant.h5) : [])
  const tag = computed(() => tabs.value.find(t => t.key === tab.value)?.tag)
  const markets = computed(() => {
    const m = event.value
    if (!m || tab.value === 'tips') return []
    return m.markets.filter(g => !tag.value || g.tags.includes(tag.value))
      .map(g => detailMarket(m,g,dictionary.value))
  })
  // Prefer the live detail snapshot. Only fetch tags missing from it.
  const panel = computed(() => {
    if (!merchant.h5 || !event.value || markets.value.length || !(tag.value || tab.value === 'tips')) return null
    return { component:MarketPanel, props:{ event:event.value, tag:tag.value || 'tips' } }
  })
  const tracker = computed(() => event.value?.sources.length
    ? { component:MediaPanel, props:{ sources:event.value.sources } } : null)
  return {
    match, siblings, tabs, markets, tracker, formatStart, feed, panel,
    now:computed(() => updated.value || Date.now()), recordsPath:merchant.h5 ? '/orders' : null,
  }
}
