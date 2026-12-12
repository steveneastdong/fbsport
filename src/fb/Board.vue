<script setup>
import { computed, onActivated, onDeactivated, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { LOCALES, matchText } from '../i18n'
import { SPORTS } from '../mock/data'
import { ES_GAMES } from '../mock/esports'
import { ODDS_FORMATS } from '../utils/odds'
import { dayCounts, leagueGroups, leagueKey } from '../utils/fixtures'
import { languages, sportIds, dateAt, dayMs } from './events.js'
import { preferences } from './preferences.js'
import { useEvents } from './useEvents.js'
import Icon from '../components/Icon.vue'
import LeagueFilter from '../components/LeagueFilter.vue'
import EventCard from './EventCard.vue'
import FeedStatus from './FeedStatus.vue'

defineOptions({name: 'Board'})
const route = useRoute()
const router = useRouter()
const active = ref(true)
onDeactivated(() => { active.value = false })
onActivated(() => { active.value = true })
const tabs = [['1','In-Play'], ['3','Today'], ['4','Early'], ['7','Outrights'], ['results','Results']]
const catalog = [...SPORTS, ...ES_GAMES.map(g => ({ ...g, icon: 'esport' }))].filter(s => sportIds[s.id])
// Keep the board filters stable while the detail route is active.
const boardQuery = ref(route.query)
watch(() => route.fullPath, () => {
  if (route.name === 'home') boardQuery.value = route.query
})
const type = computed(() => tabs.find(([key]) => boardQuery.value.type === key)?.[0] || '1')
const results = computed(() => type.value === 'results')
const sport = computed(() => {
  const id = boardQuery.value.sport
  if (!results.value && id === 'es') return id
  return catalog.find(s => String(s.id) === id)?.id ?? (results.value ? 1 : 0)
})
function select(tab, id) {
  router.replace({ path: '/bet', query: { type: tab, sport: id || undefined } })
}
const sports = computed(() => results.value ? catalog : [
  {id: 0, name:'All', icon:'all'}, ...catalog.slice(0,2),
  {id:'es', name:'Esports', icon:'esport'}, ...catalog.slice(2),
])
const today = ref(dateAt(Date.now()))
const earliest = computed(() => dateAt(Date.parse(today.value + 'T00:00:00-04:00') - 30 * dayMs))
const date = ref(today.value)
const query = computed(() => {
  if (!active.value || route.name !== 'home') return null
  const lang = languages[preferences.lang]
  if (results.value) return { kind: 'results', sport: sportIds[sport.value], start: Date.parse(date.value + 'T00:00:00-04:00'), lang }
  const filter = sport.value === 'es' ? { esports: 1 } : sport.value ? { sport: sportIds[sport.value] } : {}
  return { kind: 'list', type: type.value, lang, ...filter }
})
const { rows, loading, error, code, more, total, updated, reload } = useEvents(query)
const keyword = ref('')
const fav = ref(false)
const filterOpen = ref(false)
const selected = ref(null)
const earlyDay = ref('')
const dates = computed(() => dayCounts(rows.value, dateAt))
const filtered = computed(() => rows.value.filter(m =>
  (!earlyDay.value || dateAt(m.startTime) === earlyDay.value) &&
  (!fav.value || preferences.favorites.includes(m.id)) &&
  matchText(keyword.value, m.league, m.home, m.away)))
watch(updated, value => {
  if (!value) return
  const next = dateAt(value)
  if (next !== today.value) {
    if (date.value === today.value) date.value = next
    today.value = next
  }
  if (earlyDay.value && !dates.value.some(([d]) => d === earlyDay.value)) earlyDay.value = ''
})
const groups = computed(() => leagueGroups(filtered.value, [...catalog, {id:-1, name:'Other'}]))
const visible = computed(() => filtered.value.filter(m => !selected.value || selected.value.has(leagueKey(m))))
watch([type, sport, date, () => preferences.lang], () => {
  if (route.name !== 'home') return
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
  <main>
    <header class="blue-head">
      <b>{{ $t('FB Sports · Read only') }}</b>
      <select v-model="preferences.lang" :aria-label="$t('Language')">
        <option v-for="l in LOCALES" :key="l.value" :value="l.value">{{ l.label }}</option>
      </select>
      <button :aria-label="$t('Theme')" @click="preferences.dark = !preferences.dark"><span style="font-size:21px">{{ preferences.dark ? '☀' : '☾' }}</span></button>
    </header>
    <div class="pinned">
      <nav class="day-strip no-scrollbar">
        <button v-for="[key,label] in tabs" :key="key" :class="{on:type === key}" @click="select(key,sport)">{{ $t(label) }}</button>
      </nav>
      <nav class="sports no-scrollbar">
        <button v-for="s in sports" :key="s.id" :class="{chosen:sport === s.id}" @click="select(type,s.id)">
          <Icon :name="s.icon" :size="22" />{{ $t(s.label || s.name) }}
        </button>
      </nav>
      <div v-if="results" class="date">
        {{ $t('Kick-off date') }} · UTC−4
        <input type="date" :value="date" :max="today" :min="earliest" @change="setDate" />
      </div>
      <div v-if="type === '4' && dates.length" class="day-strip no-scrollbar">
        <button :class="{on: !earlyDay}" @click="earlyDay = ''">{{ $t('All dates') }} · UTC−4</button>
        <button v-for="[d,n] in dates" :key="d" :class="{on:earlyDay === d}" @click="earlyDay = d">{{ d.slice(5) }} ({{n}})</button>
      </div>
      <div class="tools">
        <input type="search" v-model="keyword" :placeholder="$t('Search loaded events')" />
        <button v-if="!results" :aria-pressed="fav" :aria-label="$t('Favorites')" @click="fav = !fav"><Icon name="star" :size="18"/></button>
        <select v-if="!results" v-model="preferences.format" :aria-label="$t('Odds format')">
          <option v-for="f in ODDS_FORMATS" :key="f.value" :value="f.value">{{ $t(f.label) }}</option>
        </select>
        <button :aria-pressed="!!selected" @click="filterOpen = true">{{ $t('Filter') }}</button>
      </div>
    </div>
    <FeedStatus :loading="loading" :updated="updated" :error="error" :code="code" @refresh="reload()" />
    <p v-if="!visible.length && !loading && !error && (!more || rows.length)">{{ $t('No matches') }}</p>
    <EventCard v-for="m in visible" :key="m.id" :event="m" />
    <button class="load-more" v-if="more" :disabled="loading" @click="reload(true)">{{ $t('Show more') }}<template v-if="!results"> · {{ rows.length }} / {{ total }}</template></button>
    <LeagueFilter v-if="filterOpen" :groups="groups" :selected="selected" @close="filterOpen = false" @apply="selected = $event; filterOpen = false" />
  </main>
</template>
<style scoped>
main { padding-bottom: calc(24px + var(--safe-bottom)); }
.blue-head { padding-left: 14px; font-size: 14px; }
.blue-head select { margin-left: auto; max-width: 32%; }
select, input { min-width: 0; font: inherit; background: transparent; color: inherit; border: 0; }
option { background: var(--card); color: var(--text); }
.pinned { position: sticky; top: 0; z-index: 4; background: var(--card); box-shadow: var(--shadow); }
.sports, .tools, .date { display: flex; align-items: center; padding: 0 8px; gap: 8px; }
.sports { overflow-x: auto; border-block: 1px solid var(--line); }
.sports button { flex: 0 0 auto; display: grid; justify-items: center; gap: 5px; font-size: 13px; padding: 9px 6px; min-width: 52px; border-bottom: 3px solid transparent; }
.sports .chosen { color: var(--primary); border-bottom-color: #ffc244; }
.tools, .date { font-size: 13px; padding-block: 6px; justify-content: space-between; }
.tools input, .date input { background: var(--cell); border-radius: 10px; padding: 8px; }
.tools input { flex: 1; }
.tools select { max-width: 27%; }
.tools button { min-height: 34px; display: grid; place-items: center; padding-inline: 4px; }
[aria-pressed=true] { color: var(--primary); font-weight: bold; }
p { margin: 65px 10px; color: var(--text-2); text-align: center; }
</style>
