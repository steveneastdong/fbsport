<script setup>
import { matchText } from '../i18n'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import NoticeBar from '../components/NoticeBar.vue'
import { useAppStore } from '../stores/app'
import { ES_GAMES } from '../mock/esports'
import { formatLeft, formatTime } from '../utils/odds'
import AppHeader from '../components/AppHeader.vue'
import Icon from '../components/Icon.vue'
import OddsButton from '../components/OddsButton.vue'
import TeamLogo from '../components/TeamLogo.vue'

const store = useAppStore()
const router = useRouter()
const route = useRoute()

const TABS = [
  { key: 'live', label: 'In-Play' },
  { key: 'today', label: 'Today' },
  { key: 'early', label: 'Early' },
  { key: 'parlay', label: 'Parlay' },
  { key: 'outright', label: 'Outrights' },
  { key: 'hot', label: 'Popular' },
]
const tab = ref(route.query.tab || 'live')
watch(
  () => route.query.tab,
  (t) => { if (route.name === 'esports' && TABS.some(x => x.key === t)) tab.value = t },
)
const game = ref(0)
const expanded = ref(false)
const league = ref('')
const favOnly = ref(false)
const searching = ref(false)
const keyword = ref('')

const all = computed(() => store.matches.filter((m) => m.section === 'esports'))
function inTab(m, t) {
  if (t === 'outright') return m.outright
  if (m.outright || m.status === 'finished') return false
  if (t === 'hot') return m.hot
  if (t === 'parlay') return m.status !== 'live'
  return m.status === t
}
const tabCount = (t) => all.value.filter((m) => inTab(m, t)).length
const tabList = computed(() => all.value.filter((m) => inTab(m, tab.value)))
const games = computed(() => [
  { id: 0, name: 'All', short: 'ALL', color: '#7b5cff', count: tabList.value.length },
  ...ES_GAMES.map((g) => ({ ...g, count: tabList.value.filter((m) => m.sportId === g.id).length })),
])
const leagues = computed(() => [...new Set(tabList.value.filter((m) => !game.value || m.sportId === game.value).map((m) => m.league))])
watch([tab, game], () => (league.value = ''))

const list = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return tabList.value
    .filter((m) => !game.value || m.sportId === game.value)
    .filter((m) => !league.value || m.league === league.value)
    .filter((m) => !favOnly.value || store.favorites.includes(m.id))
    .filter((m) => matchText(kw, m.home, m.away, m.league))
    .sort((a, b) => a.startTime - b.startTime)
})
const gameOf = (id) => ES_GAMES.find((g) => g.id === id)
const ml = (m) => m.markets.find((x) => x.id === 'ml').lines[0].sels
</script>

<template>
  <div class="es theme-es">
    <AppHeader />
    <NoticeBar :notices="store.notices" :unread="!!store.unreadNotices.length" @open="$router.push({ name: 'notices' })" tone="dark" />

    <div class="tabs-wrap">
      <nav class="tabs no-scrollbar">
        <button v-for="t in TABS" :key="t.key" :class="{ on: tab === t.key }" @click="tab = t.key">
          {{ $t(t.label) }}<small v-if="['live','hot','outright'].includes(t.key)" class="num">{{ tabCount(t.key) }}</small>
        </button>
      </nav>
    </div>

    <div class="games-wrap">
      <button class="expand" @click="expanded = !expanded" :aria-label="$t('All games')" :aria-expanded="expanded"><Icon :name="expanded ? 'double-up' : 'double-down'" :size="16" /></button>
    <div class="games no-scrollbar" :class="{ expanded }">
      <button v-for="g in games" :key="g.id" :class="{ on: game === g.id }" @click="game = g.id; expanded = false">
        <span class="gic" :style="{ background: g.color }">{{ g.short }}<i class="num">{{ g.count }}</i></span>
        <span class="gname">{{ $t(g.label || g.name) }}</span>
      </button>
    </div>

    </div>
    <div class="filters">
      <label class="select">
        <select v-model="league">
          <option value="">{{ $t('Filter by league') }}</option>
          <option v-for="l in leagues" :key="l" :value="l">{{ $t(l) }}</option>
        </select>
        <Icon name="down" :size="14" />
      </label>
      <button :class="{ on: favOnly }" @click="favOnly = !favOnly"><Icon name="star" :size="15" /> {{ $t('Favorites') }}</button>
      <button :class="{ on: searching }" @click="searching = !searching"><Icon name="search" :size="15" /> {{ $t('Search') }}</button>
    </div>
    <div v-if="searching" class="search">
      <Icon name="search" :size="16" />
      <input v-model="keyword" :placeholder="$t('Search team / league')" />
    </div>

    <!-- 冠军盘 -->
    <div v-if="tab === 'outright'" class="list">
      <div v-for="m in list" :key="m.id" class="card-es outright">
        <div class="o-head">
          <Icon name="trophy" :size="18" />
          <b class="ellipsis">{{ $t(m.league) }}</b>
          <span>{{ $t(gameOf(m.sportId)?.name) }}</span>
        </div>
        <div class="o-sub">
          <span v-if="m.status === 'closed'">{{ $t('Closed · Champion') }} <b>{{ $t(m.result.ranking[0]) }}</b></span>
          <span v-else>{{ $t('Closes {time} · {left} left', { time: formatTime(m.startTime), left: formatLeft(m.startTime - store.now) }) }}</span>
          <a @click="router.push({ name: 'match', params: { id: m.id } })">{{ $t('All markets') }} ›</a>
        </div>
        <div class="o-grid">
          <div v-for="s in m.markets[0].lines[0].sels" :key="s.id" class="o-item">
            <TeamLogo :name="s.name" :size="20" />
            <span class="ellipsis">{{ $t(s.name) }}</span>
            <OddsButton class="o-odds" :match-id="m.id" :sel="s" layout="row" />
          </div>
        </div>
      </div>
    </div>

    <!-- 赛事列表 -->
    <div v-else class="list">
      <div v-for="m in list" :key="m.id" class="card-es" @click="router.push({ name: 'match', params: { id: m.id } })">
        <div class="m-head">
          <button class="fav" :class="{ on: store.favorites.includes(m.id) }" @click.stop="store.toggleFavorite(m.id)"><Icon name="star" :size="14" /></button>
          <span class="gtag" :style="{ background: gameOf(m.sportId)?.color }">{{ gameOf(m.sportId)?.short }}</span>
          <div class="lg">
            <span class="ellipsis">{{ $t(m.league) }}</span>
            <small class="num">{{ formatTime(m.startTime) }}</small>
          </div>
          <b class="map">{{ m.status === 'live' ? $t(m.period) : `BO${m.bo}` }}</b>
          <span class="clock num">{{ m.status === 'live' ? $t(m.clockLabel || 'Break') : formatTime(m.startTime, false) }}</span>
          <span class="cnt num">{{ m.marketCount }}</span>
        </div>
        <div class="m-body">
          <div class="side l">
            <span class="tn">{{ $t(m.home) }}</span>
            <TeamLogo :name="m.home" :size="26" />
          </div>
          <OddsButton class="es-odds" :match-id="m.id" :sel="ml(m)[0]" :locked="m.locked" />
          <div class="center">
            <span v-if="m.status === 'live'" class="live">{{ $t('In-Play') }}</span>
            <b class="num">{{ m.score ? `${m.score[0]} - ${m.score[1]}` : 'VS' }}</b>
            <small>{{ $t('Match Winner') }}</small>
          </div>
          <OddsButton class="es-odds" :match-id="m.id" :sel="ml(m)[1]" :locked="m.locked" />
          <div class="side r">
            <TeamLogo :name="m.away" :size="26" />
            <span class="tn">{{ $t(m.away) }}</span>
          </div>
        </div>
      </div>
    </div>

    <div v-if="!list.length" class="empty">
      <div class="box"><Icon name="records" :size="46" /></div>
      <p>{{ $t('No more matches') }}</p>
      <button v-if="tab !== 'live'" @click="tab = 'live'">{{ $t('Check In-Play') }}</button>
    </div>
    <div class="bottom-space" />
  </div>
</template>

<style scoped>
.es {
  min-height: 100vh;
  background:
    radial-gradient(circle at 10% 0%, rgba(123, 92, 255, 0.25), transparent 40%),
    radial-gradient(circle at 100% 30%, rgba(255, 60, 126, 0.15), transparent 40%),
    var(--bg);
  color: var(--text);
}
.es :deep(.top) {
  background: var(--bg);
}
.tabs-wrap {
  padding: 4px 8px 6px;
}
.tabs {
  display: flex;
  overflow-x: auto;
  gap: 2px;
  padding: 4px;
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.06);
}
.tabs button {
  flex: 1 0 auto;
  height: 34px;
  padding: 0 14px;
  border-radius: 18px;
  font-size: 17px;
  font-weight: 700;
  color: var(--text-2);
}
.tabs button small {
  font-size: 11px;
  margin-left: 2px;
}
.tabs button.on {
  color: #fff;
  background: linear-gradient(90deg, #ff3c7e, #7b5cff);
  box-shadow: 0 4px 14px rgba(255, 60, 126, 0.35);
}
.games-wrap { position: relative; padding-right: 32px; }
.games-wrap .expand { position: absolute; right: 4px; top: 8px; height: 58px; width: 28px; background: var(--cell); border-radius: 10px; }
.games.expanded { display: grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap: 12px 0; }
.games.expanded button { width: auto; }
.games.expanded .gname { white-space: normal; }
.games {
  display: flex;
  gap: 2px;
  overflow-x: auto;
  padding: 6px 4px;
}
.games button {
  flex-shrink: 0;
  width: 66px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  opacity: 0.65;
}
.games button.on {
  opacity: 1;
}
.gic {
  position: relative;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  font-weight: 900;
  color: #fff;
  letter-spacing: -0.3px;
}
.games button.on .gic {
  box-shadow: 0 0 0 2px #fff, 0 0 14px rgba(123, 92, 255, 0.8);
}
.gic i {
  position: absolute;
  right: -6px;
  bottom: -4px;
  font-style: normal;
  font-size: 10px;
  background: #0a0b26;
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 0 4px;
}
.gname {
  font-size: 12px;
  white-space: nowrap;
}
.filters {
  display: flex;
  gap: 6px;
  padding: 6px 8px;
}
.select, .select select { min-width: 0; }
.select {
  flex: 1;
  position: relative;
  display: flex;
  align-items: center;
  height: 32px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--card);
  padding: 0 10px;
  color: var(--text-2);
}
.select select {
  appearance: none;
  flex: 1;
  border: 0;
  background: none;
  color: inherit;
  font-size: 14px;
  outline: none;
}
.filters > button {
  height: 32px;
  flex-shrink: 0;
  white-space: nowrap;
  padding: 0 7px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--text-2);
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
}
.filters > button.on {
  color: #fff;
  border-color: var(--primary);
}
.search {
  margin: 0 8px 6px;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  border-radius: 18px;
  background: var(--card);
  padding: 0 12px;
  color: var(--text-3);
}
.search input {
  flex: 1;
  border: 0;
  background: none;
  outline: none;
}
.list {
  padding: 4px 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.card-es {
  background: linear-gradient(180deg, #181a48, #121436);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 8px 8px 10px;
  cursor: pointer;
}
.m-head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-2);
}
.fav {
  color: var(--text-3);
  display: inline-flex;
  border: 1px solid var(--line);
  border-radius: 4px;
  padding: 1px;
}
.fav.on {
  color: #ffc53d;
}
.gtag {
  font-size: 9px;
  font-weight: 900;
  color: #fff;
  border-radius: 4px;
  padding: 2px 3px;
}
.lg {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  line-height: 1.25;
}
.lg small {
  color: var(--text-3);
}
.map {
  color: var(--text);
  font-size: 14px;
}
.clock {
  width: 48px;
  text-align: center;
  color: var(--text);
}
.cnt {
  background: var(--cell);
  border-radius: 4px;
  padding: 1px 6px;
}
.m-body {
  margin-top: 8px;
  display: grid;
  grid-template-columns: 1fr 58px 76px 58px 1fr;
  align-items: center;
  gap: 4px;
  border-radius: 8px;
  background: linear-gradient(90deg, rgba(76, 180, 255, 0.12), transparent 30%, transparent 70%, rgba(255, 60, 126, 0.12));
  border-left: 3px solid #3cb4ff;
  border-right: 3px solid #ff3c7e;
  padding: 6px 4px;
}
.side {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  min-width: 0;
  text-align: center;
}
.side.l {
  flex-direction: column-reverse;
}
.tn {
  font-size: 12px;
  word-break: break-word;
  font-weight: 600;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  line-height: 1.2;
}
.es-odds {
  min-height: 48px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--line);
}
.es-odds :deep(.val) {
  font-size: 15px;
}
.center {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
}
.center b {
  font-size: 20px;
}
.center small {
  font-size: 11px;
  color: var(--text-2);
}
.live {
  font-size: 10px;
  color: #ff3c7e;
  border: 1px solid #ff3c7e;
  border-radius: 3px;
  padding: 0 3px;
}
.outright {
  cursor: default;
}
.o-sub {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  opacity: 0.7;
  margin: -2px 0 8px;
}
.o-sub b {
  color: #ffd25a;
}
.o-sub a {
  cursor: pointer;
}
.o-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 2px 4px 8px;
  color: #ffc53d;
}
.o-head b {
  color: var(--text);
  flex: 1;
}
.o-head span {
  font-size: 12px;
  color: var(--text-3);
}
.o-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.o-item {
  display: flex;
  align-items: center;
  gap: 6px;
  background: var(--cell);
  border-radius: 8px;
  padding-left: 8px;
  font-size: 13px;
  min-width: 0;
}
.o-item span.ellipsis {
  flex: 1;
}
.o-odds {
  width: 62px;
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.05);
  justify-content: center;
}
.empty {
  text-align: center;
  padding: 50px 20px;
  color: var(--text-2);
}
.empty .box {
  width: 96px;
  height: 96px;
  margin: 0 auto 12px;
  border-radius: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, rgba(123, 92, 255, 0.5), rgba(255, 60, 126, 0.3));
  color: #fff;
}
.empty button {
  margin-top: 8px;
  padding: 8px 20px;
  border-radius: 20px;
  border: 1px solid #ff3c7e;
  color: #fff;
  font-weight: 600;
}
.bottom-space {
  height: 80px;
}
</style>
