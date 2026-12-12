<script setup>
import { computed, inject, onActivated, onDeactivated, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { LOCALES, matchText } from '../i18n'
import { SPORTS } from '../mock/data'
import { ES_GAMES } from '../mock/esports'
import { ODDS_FORMATS } from '../utils/odds'
import { dayCounts, leagueGroups, leagueKey } from '../utils/fixtures'
import { languages, dateAt, dayMs, image } from './events.js'
import { preferences, syncState } from './preferences.js'
import { useEvents } from './useEvents.js'
import { groupEventsByLeague, groupLeagues, merchantClock, sportsFor } from './board.js'
import { useFeed } from './useFeed.js'
import Icon from '../components/Icon.vue'
import LeagueCard from '../components/LeagueCard.vue'
import LeagueFilter from '../components/LeagueFilter.vue'
import EventCard from './EventCard.vue'
import FeedStatus from '../components/FeedStatus.vue'
import { updateAccess } from './access.js'
import HomeExtras from './HomeExtras.vue'

defineOptions({name: 'Board'})
const route = useRoute()
const router = useRouter()
const active = ref(true)
onDeactivated(() => { active.value = false })
onActivated(() => { active.value = true })
const merchant = inject('merchant').value
const logoutFailed = ref(false)
async function logout() {
  try {
    await updateAccess({logout:true})
    window.location.reload()
  } catch { logoutFailed.value = true }
}
const dictionary = inject('dictionary')
const h5 = merchant.h5
const clock = merchantClock(merchant.timezone)
const tabs = [['1','In-Play'], ['3','Today'], ['4','Early'], ...(h5 ? [['2','Parlay'],['for-you','For You']] : []), ['7','Outrights'], ['results','Results']]
const catalog = [...SPORTS, ...ES_GAMES.map(g => ({ ...g, icon: 'esport' }))]
// Keep the board filters stable while the detail route is active.
const boardQuery = ref(route.query)
watch(() => route.fullPath, () => {
  if (route.name === 'home') boardQuery.value = route.query
})
const type = computed(() => tabs.find(([key]) => boardQuery.value.type === key)?.[0] || '1')
const results = computed(() => type.value === 'results')
const recommended = computed(() => type.value === 'for-you')
const available = computed(() => sportsFor(catalog, merchant, type.value))
const sport = computed(() => {
  const id = boardQuery.value.sport
  if (!results.value && id === 'es') return id
  return available.value.find(s => String(s.id) === id)?.id ?? (results.value ? available.value[0]?.id : 0)
})
const sid = computed(() => available.value.find(s => s.id === sport.value)?.sid)
function select(tab, id) {
  if (type.value === tab && sport.value === id) keyword.value = ''
  router.replace({ path: '/bet', query: { type: tab, sport: id || undefined } })
}
const sports = computed(() => {
  if (results.value) return available.value
  const list = [{id:0, name:'All', icon:'all'}, ...available.value]
  if (available.value.some(s => s.sid >= 164 && s.sid <= 201 && ![176,177,178].includes(s.sid))) {
    list.splice(3, 0, {id:'es', name:'Esports', icon:'esport'})
  }
  return list
})
const today = ref(dateAt(Date.now()))
const earliest = computed(() => dateAt(Date.parse(today.value + 'T00:00:00-04:00') - 30 * dayMs))
const date = ref(today.value)
const keyword = ref('')
const search = ref('')
const fav = ref(false)
const filterOpen = ref(false)
const selected = ref(null)
const earlyDay = ref('')
const lang = computed(() => languages[preferences.lang])
const online = computed(() => active.value && route.name === 'home')
const {data: pendingOrders, refresh: refreshPending} = useFeed(() =>
  h5 && online.value && {kind:'orders', settled:false, countOnly:true, lang:lang.value},60000)
const { data: theme } = useFeed(() => h5 && { kind:'theme', lang:lang.value })
const background = computed(() => image(theme.value?.background))
const remote = computed(() => h5 && !results.value)
const searching = computed(() => remote.value && !!keyword.value.trim())
watch(keyword, (value, _, cleanup) => {
  if (!searching.value) {
    search.value = ''
    return
  }
  const timer = setTimeout(() => { search.value = value.trim() }, 400)
  cleanup(() => clearTimeout(timer))
})
const waiting = computed(() => searching.value && keyword.value.trim() !== search.value)
const filter = computed(() => sport.value === 'es' ? { esports: 1 } : sid.value ? { sport: sid.value } : {})
const scope = computed(() => ({
  type: Number(type.value), lang: lang.value, ...filter.value,
  ...(remote.value && earlyDay.value && { day:earlyDay.value }),
}))
const browse = computed(() => online.value && remote.value && !searching.value && !recommended.value)
const { data: stats, error: statsError, refresh: refreshStats } = useFeed(() =>
  browse.value && { kind:'stats', type:Number(type.value), lang:lang.value }, 30000)
const { data: esports, error: esportsError, refresh: refreshEsports } = useFeed(() =>
  browse.value && sports.value.some(s => s.id === 'es') && { kind:'stats', type:Number(type.value), lang:lang.value, esports:1 }, 30000)
const tabStats = key => stats.value?.tabs.find(t => t.type === Number(key))
const sportCount = s => {
  if (s.id === 'es') return esports.value?.tabs.find(t => t.type === Number(type.value))?.count
  const tab = tabStats(type.value)
  return s.id ? tab?.sports[s.sid] : tab?.count
}
const hot = computed(() => {
  if (!browse.value || earlyDay.value) return []
  const list = (sport.value === 'es' ? esports : stats).value?.hot || []
  return list.filter(l => (!sid.value || l.sid === sid.value) && l.count > 0)
})
function toggleHot(id) {
  selected.value = selected.value?.size === 1 && selected.value.has(id) ? null : new Set([id])
}
const { data: calendar, error: dateError, refresh: refreshDays } = useFeed(() =>
  browse.value && type.value === '4' && { kind:'days', lang:lang.value, ...filter.value }, 60000)
const { data: sale, error: leagueError, loading: leagueLoading, refresh: refreshLeagues } = useFeed(() =>
  browse.value && filterOpen.value && { kind:'leagues', ...scope.value })
const query = computed(() => {
  if (!online.value || waiting.value) return null
  if (results.value) return sid.value && { kind:'results', sport:sid.value, start:Date.parse(date.value + 'T00:00:00-04:00'), lang:lang.value }
  if (searching.value) return { kind:'search', keyword:search.value, lang:lang.value }
  if (recommended.value) return { kind:'recommendations', lang:lang.value }
  return { kind:'list', ...scope.value, ...(h5 && { orderBy:1 }), ...(remote.value && selected.value && { leagueIds:[...selected.value] }) }
})
const { rows, loading, error, code, more, total, updated, reload, streaming, notices } = useEvents(query)
function refresh() {
  refreshPending()
  reload()
  refreshStats()
  refreshEsports()
  refreshDays()
}
const dates = computed(() => remote.value
  ? (calendar.value?.days || []).map(d => [d.start, clock(d.start).date, d.count])
  : dayCounts(rows.value, dateAt).map(([d,n]) => [d,d.slice(5),n]))
const filtered = computed(() => rows.value.filter(m =>
  (remote.value || !earlyDay.value || dateAt(m.startTime) === earlyDay.value) &&
  (searching.value || !fav.value || preferences.favorites.includes(m.id)) &&
  (remote.value || matchText(keyword.value, m.league, m.home, m.away))))
watch(updated, value => {
  if (!value) return
  const next = dateAt(value)
  if (next !== today.value) {
    if (date.value === today.value) date.value = next
    today.value = next
  }
})
watch(dates, list => {
  if ((remote.value ? calendar.value : updated.value) && earlyDay.value && !list.some(([d]) => d === earlyDay.value)) earlyDay.value = ''
})
const groups = computed(() => remote.value ? groupLeagues(sale.value?.leagues || [], available.value)
  : leagueGroups(filtered.value, [...available.value, {id:-1, name:'Other'}]))
const visible = computed(() => remote.value ? filtered.value : filtered.value.filter(m => !selected.value || selected.value.has(leagueKey(m))))
// The cached board stops polling on detail. Keep its loaded league fixtures for switching.
const boardRows = inject('boardRows')
watch(visible, list => { boardRows.value = list }, { immediate:true })
const collapsed = ref(new Set())
function toggleLeague(key) {
  if (!collapsed.value.delete(key)) collapsed.value.add(key)
}
const leagueSections = computed(() => {
  if (results.value) return null
  if (h5 && !searching.value && !recommended.value) return groupEventsByLeague(visible.value)
  // Search and recommendations preserve the order returned by FB.
  return visible.value.map(m => ({ key:'single:' + m.id, name:m.league, logo:m.leagueLogo, events:[m] }))
})
watch([type, sport, earlyDay, search, selected, fav], () => collapsed.value.clear())
watch([type, sport, date, () => preferences.lang], () => {
  selected.value = null
  earlyDay.value = ''
  keyword.value = ''
  filterOpen.value = false
  fav.value = false
})
watch(earlyDay, () => { selected.value = null })
function setDate(event) {
  const d = event.target.value
  if (d >= earliest.value && d <= today.value) date.value = d
  else event.target.value = date.value
}
</script>
<template>
  <main :style="{ '--accent':theme?.accent || '#ffc244' }">
    <header class="blue-head" :style="background ? { backgroundImage:'linear-gradient(#091338aa,#091338aa),url(' + JSON.stringify(background) + ')', backgroundSize:'cover' } : {}">
      <b>{{ $t('FB Sports · Read only') }} <small v-if="stats?.total != null">{{ stats.total }}</small></b>
      <select v-model="preferences.lang" :aria-label="$t('Language')">
        <option v-for="l in LOCALES" :key="l.value" :value="l.value">{{ l.label }}</option>
      </select>
      <button :aria-label="$t('Theme')" @click="preferences.dark = !preferences.dark"><span style="font-size:21px">{{ preferences.dark ? '☀' : '☾' }}</span></button>
    </header>
    <HomeExtras v-if="h5 && online && !results && !searching" :lang="lang" :show-banner="!recommended" @recommend="select('for-you',0)" />
    <div class="pinned">
      <nav class="day-strip no-scrollbar">
        <button v-for="[key,label] in tabs" :key="key" :class="{on:type === key && !searching}" @click="select(key,sport)">
          {{ $t(label) }} <small v-if="tabStats(key)?.count != null">{{ tabStats(key).count }}</small>
        </button>
      </nav>
      <nav v-if="!searching && !recommended" class="sports no-scrollbar">
        <button v-for="s in sports" :key="s.id" :class="{chosen:sport === s.id}" @click="select(type,s.id)">
          <Icon :name="s.icon" :size="22" /><span>{{ dictionary?.sports[s.sid] || $t(s.label || s.name) }} <small v-if="sportCount(s) != null">{{ sportCount(s) }}</small></span>
        </button>
      </nav>
      <div v-if="results" class="date">
        {{ $t('Kick-off date') }} · UTC−4
        <input type="date" :value="date" :max="today" :min="earliest" @change="setDate" />
      </div>
      <div v-if="!searching && type === '4' && (dates.length || earlyDay)" class="day-strip no-scrollbar">
        <button :class="{on: !earlyDay}" @click="earlyDay = ''">{{ $t('All dates') }} · {{ clock(Date.now()).zone }}</button>
        <button v-for="[d,label,n] in dates" :key="d" :class="{on:earlyDay === d}" @click="earlyDay = d">{{ label }} <small v-if="n != null">{{ n }}</small></button>
      </div>
      <div class="tools">
        <input type="search" v-model="keyword" maxlength="80" :placeholder="$t(remote ? 'Search all events' : 'Search loaded events')" />
        <button v-if="searching" @click="keyword = ''">{{ $t('Cancel') }}</button>
        <button v-if="!results && !searching" :aria-pressed="fav" :aria-label="$t('Favorites')" @click="fav = !fav"><Icon name="star" :size="18"/></button>
        <select v-if="!results && !searching" v-model="preferences.format" :aria-label="$t('Odds format')">
          <option v-for="f in ODDS_FORMATS" :key="f.value" :value="f.value">{{ $t(f.label) }}</option>
        </select>
        <button v-if="!searching && !recommended" class="filter" :aria-label="$t('Filter')" :aria-pressed="!!selected" :disabled="leagueLoading" @click="leagueError ? refreshLeagues() : filterOpen = true">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 4h18l-7 8v6l-4 2v-8z"/>
          </svg>
          <span>{{ $t('Filter') }}</span>{{ leagueLoading ? '…' : selected ? ' (' + selected.size + ')' : '' }}
        </button>
      </div>
    </div>
    <div v-if="hot.length" class="hot day-strip no-scrollbar">
      <b>{{ $t('Hot leagues') }}</b>
      <button v-for="item in hot" :key="item.id" :class="{on:selected?.has(item.id)}" @click="toggleHot(item.id)">
        {{ item.name }} <small>{{ item.count }}</small>
      </button>
    </div>
    <button class="hint" v-if="selected && !searching" @click="selected = null">{{ $t('Clear filter') }} ×</button>
    <button class="hint" v-if="statsError || esportsError || dateError" @click="refresh">{{ $t('Counts unavailable') }} · {{ $t('Refresh') }}</button>
    <button class="hint" v-if="leagueError" @click="filterOpen = false">{{ $t('League list unavailable') }} ×</button>
    <FeedStatus :streaming="streaming" :notices="notices" :loading="loading || waiting" :updated="updated" :error="waiting ? '' : error" :code="code" @refresh="refresh" />
    <div v-if="h5" class="user-tools">
      <button v-if="merchant.devicePreferences" @click="logout">
        <Icon name="lock" :size="14"/>{{ $t(logoutFailed ? 'Retry logout' : 'Log out') }}
      </button>
      <small v-else>{{ $t(syncState.status === 'synced' ? 'Preferences synced' : syncState.status === 'offline' ? 'Sync unavailable' : 'Syncing') }}</small>
      <button @click="router.push('/orders')">{{ $t('My Bets') }} · {{ $t('Unsettled') }}
        <b>{{ pendingOrders ? (pendingOrders.approximate ? '≈' : '') + pendingOrders.total : '—' }}</b>
        <Icon name="right" :size="13"/>
      </button>
    </div>
    <template v-if="!waiting">
      <p v-if="!visible.length && !loading && !error && (!more || rows.length)">{{ $t('No matches') }}</p>
      <template v-if="leagueSections">
        <LeagueCard v-for="league in leagueSections" :key="league.key" :name="league.name" :logo="league.logo"
          :count="league.events.length" :collapsed="collapsed.has(league.key)" @toggle="toggleLeague(league.key)">
          <EventCard v-for="m in league.events" :key="m.id" :event="m" grouped />
        </LeagueCard>
      </template>
      <template v-else>
        <EventCard v-for="m in visible" :key="m.id" :event="m" />
      </template>
      <button class="load-more" v-if="more" :disabled="loading" @click="reload(true)">{{ $t('Show more') }}<template v-if="!results"> · {{ rows.length }} / {{ total }}</template></button>
    </template>
    <LeagueFilter v-if="filterOpen && (!remote || sale)" :groups="groups" :selected="selected" @close="filterOpen = false" @apply="selected = $event; filterOpen = false" />
  </main>
</template>
<style scoped>
main { padding-bottom: calc(24px + var(--safe-bottom)); }
.user-tools, .user-tools button { display:flex; align-items:center; gap:5px; }
.user-tools { padding:0 12px 5px; color:var(--text-2); justify-content:space-between; }
.user-tools button { color:var(--primary); font-size:12px; min-height:30px; }
.league { margin-inline: 8px; }
.blue-head { padding-left: 14px; font-size: 14px; }
.blue-head select { margin-left: auto; max-width: 32%; }
small { font-size: 11px; font-variant-numeric: tabular-nums; opacity: .88; }
.blue-head small { padding: 2px 6px; border-radius: 8px; background: #ffffff24; }
.hot { align-items: center; margin-top: 6px; }
.hot b { flex: none; font-size: 12px; padding-inline: 4px; color: var(--primary); }
.hot button { flex-grow: 0; }
.hint { font-size: 13px; color: var(--primary); margin: 6px 10px 0; min-height: 32px; }
select, input { min-width: 0; font: inherit; background: transparent; color: inherit; border: 0; }
option { background: var(--card); color: var(--text); }
.pinned { position: sticky; top: 0; z-index: 4; background: var(--card); box-shadow: var(--shadow); }
.sports, .tools, .date { display: flex; align-items: center; padding: 0 8px; gap: 8px; }
.sports { overflow-x: auto; border-block: 1px solid var(--line); }
.sports button { flex: 0 0 auto; display: grid; justify-items: center; gap: 5px; font-size: 13px; padding: 9px 6px; min-width: 52px; border-bottom: 3px solid transparent; }
.sports .chosen { color: var(--primary); border-bottom-color: var(--accent); }
.tools, .date { font-size: 13px; padding-block: 6px; justify-content: space-between; }
.tools input, .date input { background: var(--cell); border-radius: 10px; padding: 8px; }
.tools input { flex: 1; }
.tools select { max-width: 27%; }
.tools button { min-height: 34px; display: grid; place-items: center; padding-inline: 4px; }
.tools .filter { display: flex; align-items: center; min-width: 32px; justify-content: center; }
.filter svg { display: none; }
@media (max-width: 430px) {
  .filter svg { display: block; }
  .filter span { display: none; }
  .tools { gap: 4px; }
}
@media (max-width: 360px) {
  .blue-head { font-size: 12px; padding-left: 8px; }
}
[aria-pressed=true] { color: var(--primary); font-weight: bold; }
p { margin: 65px 10px; color: var(--text-2); text-align: center; }
</style>
