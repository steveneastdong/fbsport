<script setup>
import { computed, inject, nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { formatLeft } from '../utils/odds'
import Icon from '../components/Icon.vue'
import TeamLogo from '../components/TeamLogo.vue'
import MarketGroup from '../components/MarketGroup.vue'
import FeedStatus from '../components/FeedStatus.vue'

const route = useRoute()
const router = useRouter()
const ui = inject('matchUi')
const tab = ref(route.query.tab || 'all')
const switching = ref(false)
const { match, siblings, tabs, markets:groups, tracker, now, formatStart, recordsPath, feed, panel } = ui.useMatchDetail(route,tab,switching)
const finished = computed(() => match.value?.status === 'finished')
const showTracker = ref(true)
const collapsed = ref(new Set())
const pinned = ref([])
const tabsBar = ref(null)
const markets = computed(() => [...groups.value].sort((a,b) => pinned.value.indexOf(b.id) - pinned.value.indexOf(a.id)))

function back() {
  if (router.options.history.state.back) router.back()
  else router.replace({ name:'home' })
}
function switchMatch(id) {
  switching.value = false
  if (match.value.id !== id) router.replace({ name:'match', params:{ id } })
}
watch([() => route.params.id, () => route.query.tab], () => {
  tab.value = route.query.tab || 'all'
  collapsed.value.clear()
  pinned.value = []
  showTracker.value = true
  switching.value = false
})
watch(tabs, list => {
  if (list.length && !list.some(item => item.key === tab.value)) tab.value = 'all'
}, { immediate:true })
watch([tab,tabsBar], () => nextTick(() => {
  const bar = tabsBar.value
  const button = bar?.querySelector('.on')
  if (button) bar.scrollLeft = button.offsetLeft - (bar.clientWidth - button.offsetWidth) / 2
}))

const allClosed = computed(() => markets.value.every(m => collapsed.value.has(m.id)))
function toggleAll() {
  const close = !allClosed.value
  for (const m of markets.value) close ? collapsed.value.add(m.id) : collapsed.value.delete(m.id)
}
function togglePin(id) {
  const i = pinned.value.indexOf(id)
  if (i >= 0) pinned.value.splice(i, 1)
  else pinned.value.push(id)
}
function setCollapsed(id, value) {
  if (value) collapsed.value.add(id)
  else collapsed.value.delete(id)
}
</script>

<template>
  <div v-if="match" class="detail" :class="{ 'theme-es': match.section === 'esports' }">
    <div class="hero">
      <div class="nav">
        <button :aria-label="$t('Back')" @click="back"><Icon name="back" :size="24" /></button>
        <button class="lg ellipsis" :aria-expanded="switching" :disabled="siblings.length < 2" @click="switching = !switching">
          <TeamLogo v-if="match.leagueLogo" :src="match.leagueLogo" :name="match.league" :size="18" />
          <i v-else-if="match.leagueColor" class="lg-badge" :style="{ background: match.leagueColor }" /><span class="ellipsis">{{ $t(match.league) }}</span>
          <Icon v-if="siblings.length > 1" :name="switching ? 'up' : 'down'" :size="16" />
        </button>
        <button v-if="feed" :aria-label="$t('Favorites')" :aria-pressed="ui.isFavorite(match.id)"
          @click="ui.toggleFavorite(match.id)"><Icon name="star" :size="20" /></button>
        <button v-if="recordsPath" :aria-label="$t('My Bets')" @click="router.push(recordsPath)"><Icon name="records" :size="22" /></button>
      </div>
      <template v-if="switching">
        <div class="shade" @click="switching = false" />
        <div class="siblings">
          <button v-for="m in siblings" :key="m.id" :class="{ chosen: m.id === match.id }" @click="switchMatch(m.id)">
            <span>{{ $t(m.home) }}</span><b>{{ m.score ? m.score.join(' - ') : formatStart(m.startTime) }}</b><span>{{ $t(m.away) }}</span>
          </button>
        </div>
      </template>
      <div v-if="match.outright" class="out-hero">
        <div class="trophy"><Icon name="trophy" :size="34" /></div>
        <b>{{ $t(match.home) }}</b>
        <small v-if="match.status === 'closed'">{{ $t('Season ended · {time}', { time: formatStart(match.startTime) }) }}</small>
        <small v-else>{{ $t('Outright · Closes {time} · {left} left', { time: formatStart(match.startTime), left: formatLeft(match.startTime - now) }) }}</small>
      </div>
      <div v-else class="vs">
        <div class="t"><TeamLogo :src="match.homeLogo" :name="match.home" :size="50" /><span>{{ $t(match.home) }}</span></div>
        <div class="mid">
          <template v-if="match.status === 'live' || finished">
            <small v-if="finished">{{ $t('FT') }}<template v-if="match.bo"> · BO{{ match.bo }}</template></small>
            <small v-else>{{ $t(match.period) }} {{ $t(match.clockLabel) }}<template v-if="match.bo"> · BO{{ match.bo }}</template></small>
            <b class="num">{{ match.score ? `${match.score[0]} - ${match.score[1]}` : 'VS' }}</b>
          </template>
          <template v-else>
            <small>{{ $t('Not started') }}</small>
            <small class="num">{{ formatStart(match.startTime) }}</small>
            <b>VS</b>
          </template>
        </div>
        <div class="t"><TeamLogo :src="match.awayLogo" :name="match.away" :size="50" /><span>{{ $t(match.away) }}</span></div>
      </div>
      <button v-if="tracker && !finished" :aria-expanded="showTracker" class="live-tag on" @click="showTracker = !showTracker">
        <Icon name="tv" :size="14" /> {{ $t('Live tracker') }} <Icon :name="showTracker ? 'up' : 'down'" :size="12" />
      </button>
      <div v-else-if="!match.outright && !finished" class="live-tag"><Icon name="tv" :size="14" /> {{ $t('No live stream') }}</div>
    </div>

    <!-- 实时追踪（滚球）/ 技术统计（完场） -->
    <component v-if="tracker && (finished || showTracker)"
      :is="tracker.component" :key="match.id" v-bind="tracker.props" />
    <FeedStatus v-if="feed" v-bind="feed" />

    <!-- 比分统计：分节比分 + 进球时间线 -->
    <section v-if="match.periods?.length || match.corners || match.cards || match.yellows || match.reds || match.events?.length" class="card stats">
      <div v-if="match.periods?.length" class="period-table no-scrollbar" :style="{ '--n': match.periods.length }">
        <div class="st-row head">
          <span>{{ finished ? $t('Result') : $t('Score') }}</span>
          <span v-for="p in match.periods" :key="p.label">{{ $t(p.label) }}</span>
        </div>
        <div v-for="(t, side) in [match.home, match.away]" :key="side" class="st-row">
          <span class="ellipsis">{{ $t(t) }}</span>
          <b v-for="p in match.periods" :key="p.label" class="num" :class="{ hi: p.score[side] > p.score[1 - side] }">{{ p.score[side] }}</b>
        </div>
      </div>
      <div v-if="match.corners || match.cards || match.yellows || match.reds" class="counts">
        <span v-if="match.corners">{{ $t('Corners') }} <b class="num">{{ match.corners.join(' - ') }}</b></span>
        <span v-if="match.cards">{{ $t('Bookings') }} <b class="num">{{ match.cards.join(' - ') }}</b></span>
        <span v-else-if="match.yellows">{{ $t('Yellow Cards') }} <b class="num">{{ match.yellows.join(' - ') }}</b></span>
        <span v-if="match.reds?.[0] + match.reds?.[1]">{{ $t('Red Cards') }} <b class="num">{{ match.reds[0] }} - {{ match.reds[1] }}</b></span>
      </div>
      <div v-if="match.events?.length" class="goals">
        <span v-for="(e, i) in match.events" :key="i" :class="e.side ? 'away' : 'home'">{{ { 12: '🏒', 21: '🏑' }[match.sportId] || '⚽' }} {{ e.min }}' {{ $t(e.side ? match.away : match.home) }}</span>
      </div>
    </section>

    <!-- 冠军盘赛季结果 -->
    <template v-if="match.outright && match.status === 'closed'">
      <section class="card stats">
        <div class="res-title"><Icon name="trophy" :size="16" /> {{ $t('Final standings') }}</div>
        <div v-for="(t, i) in match.result.ranking" :key="t" class="rank-row">
          <span class="no" :class="'n' + i">{{ i + 1 }}</span><TeamLogo :name="t" :size="18" /><span class="ellipsis">{{ $t(t) }}</span>
        </div>
      </section>
      <section v-for="mk in match.result.markets" :key="mk.id" class="card stats">
        <div class="res-title">{{ $t(mk.name) }}</div>
        <div class="res-teams">{{ mk.teams.map((x) => $t(x)).join('、') }}</div>
      </section>
      <div class="ended">{{ $t('Betting closed. Related bets were settled automatically by final standings') }} <button @click="router.push('/results')">{{ $t('View Results') }}</button></div>
    </template>

    <div v-if="finished" class="ended">
      <Icon name="lock" :size="16" /> {{ $t('Match ended. All markets are closed and bets will settle automatically') }}
      <button @click="router.push('/results')">{{ $t('View Results') }}</button>
    </div>

    <div v-if="!match.outright && !finished" class="tabs-wrap">
      <nav ref="tabsBar" class="tabs no-scrollbar">
        <button v-for="t in tabs" :key="t.key" :class="{ on: tab === t.key }" :aria-pressed="tab === t.key" @click="tab = t.key">{{ $t(t.label) }}</button>
        <button v-if="markets.length" class="collapse" @click="toggleAll" :aria-label="$t('Toggle all')"><Icon :name="allClosed ? 'double-down' : 'double-up'" :size="16" /></button>
      </nav>
    </div>

    <div v-if="match.locked && !finished" class="locked-tip"><Icon name="lock" :size="14" /> {{ $t('Markets suspended, please wait') }}</div>

    <div v-if="!finished && match.status !== 'closed'" class="markets">
      <component v-if="panel" :is="panel.component" v-bind="panel.props" />
      <p v-else-if="!markets.length" class="empty">{{ $t('No markets available') }}</p>
      <MarketGroup v-for="mk in markets" :key="mk.id" :match="match" :market="mk"
        :collapsed="collapsed.has(mk.id)" @update:collapsed="setCollapsed(mk.id,$event)"
        pinnable :pinned="pinned.includes(mk.id)" @pin="togglePin(mk.id)" />
      <div class="bottom-space" />
    </div>
  </div>
  <div v-else class="nf">
    <FeedStatus v-if="feed && (feed.loading || feed.error)" v-bind="feed" />
    <p v-else>{{ $t('Match not found or finished') }}</p>
    <button @click="router.replace('/')">{{ $t('Back to home') }}</button>
  </div>
</template>

<style scoped>
.res-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  font-size: 14px;
  margin-bottom: 6px;
}
.res-teams {
  font-size: 13px;
  color: var(--text-2);
}
.rank-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 0;
  font-size: 13px;
}
.rank-row .no {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 11px;
  background: var(--cell);
  color: var(--text-2);
}
.rank-row .no.n0 {
  background: #f5b700;
  color: #fff;
}
.rank-row .no.n1 {
  background: #b7bcc8;
  color: #fff;
}
.rank-row .no.n2 {
  background: #cd8a4f;
  color: #fff;
}
.stats {
  margin: 10px 12px 0;
  padding: 10px 12px;
}
.period-table { overflow-x: auto; }
.st-row {
  display: grid;
  grid-template-columns: minmax(94px, 1fr) repeat(var(--n), 48px);
  align-items: center;
  font-size: 13px;
  padding: 4px 0;
}
.st-row > :not(:first-child) {
  text-align: center;
}
.st-row.head {
  color: var(--text-3);
  font-size: 11px;
}
.st-row b.hi {
  color: var(--primary);
}
.goals {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
  border-top: 1px solid var(--line);
  margin-top: 6px;
  padding-top: 8px;
  font-size: 12px;
  color: var(--text-2);
}
.ended {
  margin: 12px;
  padding: 16px;
  border-radius: 12px;
  background: var(--card);
  color: var(--text-2);
  font-size: 13px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  text-align: center;
}
.ended button {
  color: #fff;
  background: var(--primary);
  border-radius: 16px;
  padding: 6px 18px;
}
.detail {
  min-height: 100vh;
}
.shade { position: fixed; inset: 50px 0 0; background: #08133466; z-index: 35; }
.siblings { position: absolute; top: 50px; left: 0; right: 0; max-height: 50vh; overflow-y: auto; overscroll-behavior: contain; z-index: 36; background: var(--card); padding: 8px; border-radius: 0 0 14px 14px; }
.siblings button { overflow-wrap: anywhere; display: grid; grid-template-columns: 1fr 92px 1fr; align-items: center; color: var(--text); width: 100%; padding: 15px 8px; gap: 6px; font-size: 13px; border-bottom: 1px solid var(--line); }
.siblings .chosen { background: var(--hero); color: white; border-radius: 9px; }
.tabs .collapse { position: sticky; right: -6px; background: var(--card); }
.hero {
  position: relative;
  color: #fff;
  padding: 0 12px 16px;
  border-radius: 0 0 18px 18px;
  background:
    radial-gradient(circle at 85% 10%, rgba(255, 255, 255, 0.12), transparent 40%),
    linear-gradient(160deg, var(--hero), var(--hero-2));
}
.nav {
  display: flex;
  align-items: center;
  height: 50px;
  gap: 8px;
}
.nav button {
  display: inline-flex;
  color: #fff;
}
.nav [aria-pressed=true] { color: #ffd54f; }
.nav [aria-pressed=true] :deep(path) { fill: currentColor; }
.lg {
  min-width: 0;
  flex: 1;
  text-align: center;
  font-weight: 600;
  font-size: 16px;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 6px;
}
.lg-badge {
  width: 16px;
  height: 16px;
  border-radius: 4px;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.5);
}
.vs {
  display: flex;
  align-items: center;
  padding: 8px 0;
}
.t {
  min-width: 0;
  overflow-wrap: anywhere;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  font-weight: 700;
  font-size: 15px;
  text-align: center;
}
.mid {
  flex: 0 0 110px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.mid small {
  font-size: 13px;
  opacity: 0.9;
}
.mid b {
  font-size: 26px;
}
.counts {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  padding: 8px 0 0;
  font-size: 12px;
  color: var(--text-2);
}
.counts b {
  color: var(--text);
  margin-left: 2px;
}
.live-tag {
  margin: 4px auto 0;
  width: max-content;
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  padding: 4px 12px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.15);
}
.live-tag.on {
  color: inherit;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.out-hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 4px 0 6px;
}
.out-hero .trophy {
  width: 60px;
  height: 60px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.15);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffd54f;
}
.out-hero b {
  font-size: 18px;
}
.out-hero small {
  opacity: 0.85;
}
.tabs-wrap {
  position: sticky;
  top: 0;
  z-index: 10;
  background: var(--bg);
  padding: 10px 8px 6px;
}
.tabs {
  position: relative;
  display: flex;
  gap: 4px;
  overflow-x: auto;
  background: var(--card);
  border-radius: 10px;
  padding: 6px;
}
.tabs button {
  flex-shrink: 0;
  padding: 6px 12px;
  font-size: 15px;
  color: var(--text-2);
  border-radius: 6px;
}
.tabs button.on {
  color: var(--text);
  font-weight: 700;
  font-size: 17px;
}
.locked-tip {
  margin: 0 8px 8px;
  padding: 8px 12px;
  border-radius: 8px;
  background: #fff4e0;
  color: #b26a00;
  font-size: 13px;
  display: flex;
  align-items: center;
  gap: 6px;
}
.markets {
  padding: 0 8px;
}
.empty { color: var(--text-2); text-align: center; padding: 20px 0; }
.bottom-space {
  height: 80px;
}
.detail:has(:deep(.player.floating)) .bottom-space {
  height: calc(165px + var(--safe-bottom));
}
.nf {
  padding: 120px 20px;
  text-align: center;
  color: var(--text-2);
}
.nf button {
  color: var(--primary);
}
</style>
