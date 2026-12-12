<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAppStore } from '../stores/app'
import { t, matchText } from '../i18n'
import { SPORTS } from '../mock/data'
import { ES_GAMES } from '../mock/esports'
import { finishedBetween, resultOf } from '../mock/engine'
import { outrightResult, outrightsEndedBetween } from '../mock/outright'
import { VR_SPORTS, virtualResults } from '../mock/virtual'
import { dateKey, dayStart } from '../utils/calendar'
import { formatTime } from '../utils/odds'
import Icon from '../components/Icon.vue'
import TeamLogo from '../components/TeamLogo.vue'

const store = useAppStore()
const router = useRouter()

const route = useRoute()
const vr = ref('football')
const mode = ref('sports')
const sort = ref('league')
const sport = ref(0)
const keyword = ref('')
const limit = ref(60)
const leagueLimits = ref({})
const earliest = new Date(2000, 0, 1).getTime()
const minute = computed(() => Math.floor(store.now / 60000) * 60000)
const today = computed(() => dayStart(minute.value))
const selected = ref(null)
const from = computed(() => selected.value ?? today.value)
const to = computed(() => Math.min(minute.value, dayStart(from.value, 1) - 1))
function setDay(d) {
  if (!Number.isFinite(d) || d < earliest || d > today.value) return
  selected.value = d === today.value ? null : d
}
watch(() => route.query.vr, value => {
  if (route.name === 'results' && VR_SPORTS.some(s => s.key === value)) {
    mode.value = 'vr'
    vr.value = value
    selected.value = null
  }
}, { immediate: true })
watch(mode, () => { keyword.value = '' })
watch([keyword, sport, vr, mode, from, sort], () => { limit.value = 60; leagueLimits.value = {}; collapsed.value.clear() })
const all = computed(() => finishedBetween(from.value - 1, to.value))
const vrRows = computed(() => {
  const kw = keyword.value.trim()
  return virtualResults(vr.value, from.value, to.value, m => !kw || matchText(kw, m.league, m.home, m.away, ...(m.runners || []).map(r => r.name)), limit.value + 1)
})
const vrGroups = computed(() => {
  const map = new Map()
  for (const row of vrRows.value.slice(0,limit.value)) {
    const key = sort.value === 'league' ? row.league : ''
    if (!map.has(key)) map.set(key, [])
    map.get(key).push(row)
  }
  return [...map]
})
const SPORT_TABS = [
  ...SPORTS.map((s) => ({ id: s.id, name: s.name, icon: s.icon })),
  ...ES_GAMES.map((g) => ({ id: g.id, name: g.short, icon: 'esport' })),
]
// 冠军盘：当天截止的赛季
const seasons = computed(() => {
  const k = keyword.value.trim()
  return outrightsEndedBetween(from.value - 1, to.value)
    .map((s) => ({ ...s, res: outrightResult(s.id) }))
    .filter((s) => matchText(k, s.league, s.res.ranking[0]))
})
const tabs = computed(() => {
  const c = {}
  for (const m of all.value) c[m.sportId] = (c[m.sportId] || 0) + 1
  return [
    { id: 0, name: 'All', icon: 'all', count: all.value.length },

    ...SPORT_TABS.map((t) => ({ ...t, count: c[t.id] || 0 })),
  ]
})
const list = computed(() => {
  const k = keyword.value.trim()
  return all.value.filter((m) => (!sport.value || m.sportId === sport.value) && matchText(k, m.home, m.away, m.league))
})
const groups = computed(() => {
  const map = new Map()
  for (const m of list.value) {
    const key = sort.value === 'league' ? m.league : ''
    if (!map.has(key)) map.set(key, { league: key, color: m.leagueColor, count: 0, items: [] })
    const group = map.get(key)
    group.count++
    const pageSize = key ? (leagueLimits.value[key] ?? 5) : limit.value
    if (group.items.length < pageSize) group.items.push({ ...m, res: resultOf(m.id, m.endTime + 1) })
  }
  return [...map.values()].sort((a, b) => t(a.league).localeCompare(t(b.league)))
})
const collapsed = ref(new Set())
function toggle(lg) {
  const s = new Set(collapsed.value)
  s.has(lg) ? s.delete(lg) : s.add(lg)
  collapsed.value = s
}
function brief(m) {
  const p = m.res.periods
  const k = m.model.kind
  const sc = (x) => `${x.score[0]}-${x.score[1]}`
  if (k === 'football' && (m.model.parts || 2) === 2) return p[0] ? t('HT {score}', { score: sc(p[0]) }) : ''
  if (k === 'fight') return p.map((x) => `${t(x.label)} · ${t(x.note)}`).join('')
  if (k === 'innings' && m.model.game === 'cricket') return p.map((x) => t(x.note)).join('  ')
  if (k === 'race' || k === 'golf' || (k === 'football' && m.model.parts === 3)) return p.map((x) => `${t(x.label)} ${sc(x)}`).join('  ')
  return p.map(sc).join('  ')
}
// 胜方（高尔夫、赛车类数字小者胜；平局返回 -1）
function winSide(m) {
  const [a, b] = m.res.score
  if (a === b) return -1
  const low = m.model.kind === 'golf' || m.model.kind === 'race'
  return a < b === low ? 0 : 1
}
function open(m) {
  router.push({ name: 'match', params: { id: m.id } })
}
</script>

<template>
  <div class="results">
    <header class="blue-head">
      <button @click="router.back()" :aria-label="$t('Back')"><Icon name="back" /></button>
      <nav class="modes">
        <button v-for="(name,id) in {sports:'Results',out:'Outrights',vr:'Virtual'}" :key="id" :class="{on: mode === id}" @click="mode = id">{{ $t(name) }}</button>
      </nav>
      <button @click="router.push('/records')" :aria-label="$t('My Bets')"><Icon name="records" /></button>
    </header>
    <div v-if="mode === 'sports'" class="sports no-scrollbar">
      <button v-for="t in tabs" :key="t.id" :class="{ on: sport === t.id, zero: !t.count }" @click="sport = t.id">
        <span class="sport-count"><Icon :name="t.icon" :size="18" /><small class="num">{{ t.count }}</small></span>{{ $t(t.name) }}
      </button>
    </div>
    <div v-else-if="mode === 'vr'" class="day-strip">
      <button v-for="s in VR_SPORTS" :key="s.key" :class="{on: vr === s.key}" @click="vr = s.key">{{ $t(s.name) }}</button>
    </div>
    <div class="dates">
      <button :disabled="from <= earliest" @click="setDay(dayStart(from,-1))">‹ {{ dateKey(dayStart(from,-1)).slice(5) }}</button>
      <input type="date" :min="dateKey(earliest)" :value="dateKey(from)" :max="dateKey(today)" @change="setDay(Date.parse($event.target.value+'T00:00:00'))" />
      <button :disabled="from === today" @click="setDay(dayStart(from,1))">{{ dateKey(dayStart(from,1)).slice(5) }} ›</button>
    </div>
    <div class="search">
      <Icon name="search" :size="16" />
      <button v-if="mode !== 'out'" class="sort" @click="sort = sort === 'league' ? 'time' : 'league'">{{ $t(sort === 'league' ? 'League' : 'Time') }} <Icon name="swap" :size="15" /></button>
      <input v-model="keyword" :placeholder="$t('Search team / league')" />
    </div>

    <template v-if="mode === 'vr'">
      <div v-if="!vrRows.length" class="empty">{{ $t('No results') }}</div>
      <section class="card lg" v-for="[league,rows] in vrGroups" :key="league">
        <div v-if="league" class="lg-head" @click="toggle(league)">
          <b>{{ $t(league) }}</b><Icon :name="collapsed.has(league) ? 'down' : 'up'" :size="16" />
        </div>
        <template v-if="!collapsed.has(league)">
          <div class="row" v-for="m in rows" :key="m.id">
            <span class="time num">{{ formatTime(m.kickoff,false) }}</span>
            <div class="teams">
              <small v-if="!league" class="brief">{{ $t(m.league) }}</small>
              <template v-if="m.final">
                <div class="t"><span class="ellipsis">{{ $t(m.home) }}</span><b>{{ m.final.join(' - ') }}</b><span class="ellipsis">{{ $t(m.away) }}</span></div>
                <small class="brief">{{ $t('HT') }} {{ m.halfFinal.join(' - ') }}</small>
              </template>
              <template v-else>
                <b>{{ $t(m.home) }}</b>
                <span v-for="n in m.order.slice(0,3)" :key="n">#{{ n }} {{ $t(m.runners[n-1].name) }}</span>
              </template>
            </div>
          </div>
        </template>
      </section>
    </template>
    <template v-else-if="mode === 'out'">
      <div v-if="!seasons.length" class="empty">{{ $t('No outright results') }}</div>
      <section v-for="s in seasons.slice(0,limit)" :key="s.id" class="card lg season" @click="router.push({ name: 'match', params: { id: s.id } })">
        <div class="lg-head">
          <i class="badge" :style="{ background: s.leagueColor }" />
          <b class="ellipsis">{{ $t(s.league) }}</b>
          <small class="num">{{ $t('Closed {time}', { time: formatTime(s.deadline) }) }}</small>
          <Icon name="right" :size="14" />
        </div>
        <div class="champ"><Icon name="trophy" :size="18" /><TeamLogo :name="s.res.ranking[0]" :size="22" /><b>{{ $t(s.res.ranking[0]) }}</b><small>{{ $t('Winner') }}</small></div>
        <div v-for="mk in s.res.markets.slice(1)" :key="mk.id" class="mk-line"><small>{{ $t(mk.name) }}</small><span>{{ mk.teams.map((x) => $t(x)).join('、') }}</span></div>
      </section>
    </template>
    <template v-else>
    <div v-if="!groups.length" class="empty">{{ $t('No results') }}</div>
    <section v-for="g in groups" :key="g.league" class="card lg">
      <div v-if="g.league" class="lg-head" @click="toggle(g.league)">
        <i class="badge" :style="{ background: g.color }" />
        <b class="ellipsis">{{ $t(g.league) }}</b>
        <small class="num">{{ g.count }}</small>
        <Icon :name="collapsed.has(g.league) ? 'down' : 'up'" :size="14" />
      </div>
      <template v-if="!collapsed.has(g.league)">
        <div v-for="m in g.items" :key="m.id" class="row" @click="open(m)">
          <div class="time">
            <span class="num">{{ formatTime(m.startTime) }}</span>
            <small>{{ $t('FT') }}</small>
          </div>
          <div class="teams">
            <small v-if="!g.league" class="brief">{{ $t(m.league) }}</small>
            <div class="t" :class="{ win: winSide(m) === 0 }">
              <TeamLogo :name="m.home" :size="18" /><span class="ellipsis">{{ $t(m.home) }}</span><b class="num">{{ m.res.score[0] }}</b>
            </div>
            <div class="t" :class="{ win: winSide(m) === 1 }">
              <TeamLogo :name="m.away" :size="18" /><span class="ellipsis">{{ $t(m.away) }}</span><b class="num">{{ m.res.score[1] }}</b>
            </div>
            <div v-if="brief(m)" class="brief num">{{ brief(m) }}</div>
          </div>
          <Icon name="right" :size="14" class="arrow" />
        </div>
        <button v-if="g.league && g.count > g.items.length" class="load-more"
          @click="leagueLimits[g.league] = g.items.length + 30">{{ $t('Show more') }}</button>
      </template>
    </section>
    </template>
    <button class="load-more" v-if="(mode !== 'sports' || sort === 'time') && limit < (mode === 'vr' ? vrRows.length : mode === 'out' ? seasons.length : list.length)" @click="limit += 60">{{ $t('Show more') }}</button>
    <div class="bottom-space" />
  </div>
</template>

<style scoped>
.results {
  min-height: 100vh;
  background: var(--bg);
}
.blue-head { position: sticky; top: 0; z-index: 6; }
.modes { display: flex; border: 1px solid #ffffff42; border-radius: 9px; overflow: hidden; }
.modes button { padding: 5px 10px; min-height: 32px; font-size: 13px; }
.modes .on { background: #ffffff34; font-weight: bold; }
.dates { display: flex; justify-content: space-around; padding-top: 14px; color: var(--text-2); }
.dates input { font-weight: bold; color: var(--text); background: var(--card); border-radius: 8px; border: none; padding: 6px; }
.dates :disabled { opacity: .4; }
.sort { display: flex; align-items: center; gap: 4px; color: var(--primary); font-size: 12px; }
.search input { min-width: 0; }
.sports {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding: 10px 12px 0;
}
.sports button {
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 58px;
  padding: 6px 8px;
  border-radius: 10px;
  background: var(--card);
  color: var(--text-2);
  font-size: 12px;
  position: relative;
}
.sport-count { display: flex; gap: 4px; align-items: center; }
.sport-count small { font-size: 11px; }
.sports button.on {
  color: var(--primary);
  box-shadow: inset 0 0 0 1.5px var(--primary);
}
.sports button.zero {
  opacity: 0.45;
}
.search {
  margin: 10px 12px 0;
  display: flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 12px;
  border-radius: 18px;
  background: var(--card);
  color: var(--text-3);
}
.search input {
  flex: 1;
  border: 0;
  outline: 0;
  background: none;
  color: var(--text);
  font-size: 13px;
}
.empty {
  padding: 60px 0;
  text-align: center;
  color: var(--text-3);
}
.lg {
  margin: 10px 12px 0;
  overflow: hidden;
}
.lg-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  font-size: 14px;
}
.lg-head b {
  flex: 1;
}
.lg-head small {
  color: var(--text-3);
}
.badge {
  width: 4px;
  height: 14px;
  border-radius: 2px;
}
.row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-top: 1px solid var(--line);
}
.time {
  width: 46px;
  display: flex;
  flex-direction: column;
  font-size: 12px;
  color: var(--text-2);
}
.time small {
  color: var(--text-3);
  font-size: 11px;
}
.teams {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.t {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-2);
}
.t .ellipsis {
  flex: 1;
}
.t b {
  min-width: 24px;
  text-align: right;
  font-size: 15px;
}
.t.win {
  color: var(--text);
  font-weight: 600;
}
.t.win b {
  color: var(--primary);
}
.brief {
  font-size: 11px;
  color: var(--text-3);
}
.arrow {
  color: var(--text-3);
}
.season {
  padding-bottom: 10px;
}
.champ {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 2px 12px 8px;
  color: #e0a100;
  font-size: 15px;
}
.champ small {
  color: var(--text-3);
  font-size: 12px;
}
.mk-line {
  display: flex;
  gap: 10px;
  padding: 3px 12px;
  font-size: 12px;
  color: var(--text-2);
}
.mk-line small {
  flex: none;
  width: 64px;
  color: var(--text-3);
}
.bottom-space {
  height: 40px;
}
</style>
