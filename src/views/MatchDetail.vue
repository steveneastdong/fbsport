<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAppStore } from '../stores/app'
import { t } from '../i18n'
import { hcpLabel, ouLabel, selectionLabel } from '../mock/data'
import { formatLeft, formatTime } from '../utils/odds'
import ScoreGrid from '../components/ScoreGrid.vue'
import Icon from '../components/Icon.vue'
import TeamLogo from '../components/TeamLogo.vue'
import OddsButton from '../components/OddsButton.vue'
import LiveTracker from '../components/LiveTracker.vue'
import { getStatic, trackerSupported } from '../mock/engine'

const route = useRoute()
const router = useRouter()
const store = useAppStore()
store.ensureMatch(route.params.id)
const match = computed(() => store.matchById(route.params.id))
const finished = computed(() => match.value?.status === 'finished')
const hasTracker = computed(() => !match.value?.outright && trackerSupported(getStatic(match.value?.id)))
const showTracker = ref(true)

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
const tab = ref(TABS.some((t) => t.key === route.query.tab) ? route.query.tab : 'all') // 列表卡片「角球 / 罚牌」直达
// 详情页之间跳转时组件复用：按新路由重置分类
watch(
  () => [route.params.id, route.query.tab],
  () => {
    store.ensureMatch(route.params.id)
    tab.value = TABS.some((t) => t.key === route.query.tab) ? route.query.tab : 'all'
  },
)
// 选中的分类滚到可见区域（从卡片「角球 / 罚牌」直达时）
watch(tab, () => nextTick(() => document.querySelector('.tabs .on')?.scrollIntoView({ inline: 'center', block: 'nearest' })), { immediate: true })
// 「让球/大小」标签按项目取让球盘名（篮球让分、网球让局）
const hcpTabLabel = computed(() => {
  const name = (match.value?.markets.find((m) => m.id === 'hcpset') || match.value?.markets.find((m) => m.id === 'hcp'))?.name
  if (!name && match.value?.markets.some(m => m.id === 'hcpmap')) return 'Map Handicap'
  if (!name) return 'O/U' // 没有让球类盘口（如格斗）时只有大小
  return name !== 'Handicap' ? `${name} & O/U` : 'Handicap & O/U'
})
const collapsed = ref(new Set())
const pinned = ref([])
const switching = ref(false)
const siblings = computed(() => match.value && !match.value.outright
  ? store.matches.filter(m => !m.outright && m.sportId === match.value.sportId && m.league === match.value.league
    && (m.id === match.value.id || m.status !== 'finished')).sort((a,b) => a.startTime - b.startTime)
  : [])
function switchMatch(id) {
  switching.value = false
  if (match.value.id !== id) router.replace({ name: 'match', params: { id } })
}
watch(() => route.params.id, () => {
  collapsed.value.clear()
  pinned.value = []
  showTracker.value = true
  switching.value = false
})

function inTab(key, list) {
  if (key === 'hot') return list.filter((m) => ['hcpset', 'hcp', 'ou', '1x2', 'ml'].includes(m.id))
  if (key === 'hcpou') return list.filter((m) => !m.cat && (m.group === 'hcp' || m.group === 'ou'))
  if (key === 'corners' || key === 'cards' || key === 'goals' || key === 'half') return list.filter((m) => m.cat === key)
  if (key === 'cs') return list.filter((m) => m.group === 'cs')
  if (key === 'other') return list.filter((m) => !m.cat && (m.group === 'other' || m.group === 'win'))
  return list
}
const markets = computed(() => {
  if (!match.value) return []
  return [...inTab(tab.value, match.value.markets)].sort((a, b) => pinned.value.indexOf(b.id) - pinned.value.indexOf(a.id))
})
// 只显示有盘口的分类（格斗、预测等没有波胆）
const tabs = computed(() => (match.value ? TABS.filter((t) => t.key === 'all' || inTab(t.key, match.value.markets).length) : []))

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
function toggle(id) {
  const s = new Set(collapsed.value)
  s.has(id) ? s.delete(id) : s.add(id)
  collapsed.value = s
}

function heads(mk) {
  const m = match.value
  if (mk.id === 'outright') return []
  const names = mk.lines[0].sels.map((s) => s.name).join(',')
  if (names === 'home,draw,away') return [m.home, 'Draw', m.away]
  if (names === 'home,none,away') return [m.home, 'No Goal', m.away]
  if (names === 'home,away') return [m.home, m.away]
  if (names === 'over,under') return ['Over', 'Under']
  if (names === 'odd,even') return ['Odd', 'Even']
  if (names === 'yes,no') return ['Yes', 'No']
  return []
}

const SEL_TEXT = {
  '1X': 'Home or Draw',
  12: 'Home or Away',
  X2: 'Draw or Away',
  ...Object.fromEntries(['home', 'draw', 'away'].flatMap((a) => ['home', 'draw', 'away'].map((b) => [`${a}/${b}`, `${a[0].toUpperCase() + a.slice(1)}/${b[0].toUpperCase() + b.slice(1)}`]))),
}
function label(mk, s) {
  if (mk.id === 'threeWay') return hcpLabel(s.name === 'away' ? -s.line : s.line)
  if (mk.id === 'winBoth') return t(selectionLabel(match.value, mk, null, s))
  if (mk.id.endsWith('Exact')) return s.name
  if (mk.group === 'hcp') return t(hcpLabel(s.line))
  if (mk.group === 'ou') return t((s.name === 'over' ? 'Over ' : 'Under ') + ouLabel(s.line))
  if (mk.id === 'cs' || mk.group === 'outright' || mk.id === 'outright') return t(s.name)
  if (SEL_TEXT[s.name]) return t(SEL_TEXT[s.name]) // 双重机会 / 半全场
  if (mk.id === 'tg') return t('{n} Goals', { n: s.name })
  return ''
}
</script>

<template>
  <div v-if="match" class="detail" :class="{ 'theme-es': match.section === 'esports' }">
    <div class="hero">
      <div class="nav">
        <button :aria-label="$t('Back')" @click="router.back()"><Icon name="back" :size="24" /></button>
        <button class="lg ellipsis" :disabled="siblings.length < 2" @click="switching = !switching">
          <i class="lg-badge" :style="{ background: match.leagueColor }" /><span class="ellipsis">{{ $t(match.league) }}</span>
          <Icon v-if="siblings.length > 1" :name="switching ? 'up' : 'down'" :size="16" />
        </button>
        <button @click="router.push('/records')"><Icon name="records" :size="22" /></button>
      </div>
      <template v-if="switching">
        <div class="shade" @click="switching = false" />
        <div class="siblings">
          <button v-for="m in siblings" :key="m.id" :class="{ chosen: m.id === match.id }" @click="switchMatch(m.id)">
            <span>{{ $t(m.home) }}</span><b>{{ m.score ? m.score.join(' - ') : formatTime(m.startTime) }}</b><span>{{ $t(m.away) }}</span>
          </button>
        </div>
      </template>
      <div v-if="match.outright" class="out-hero">
        <div class="trophy"><Icon name="trophy" :size="34" /></div>
        <b>{{ $t(match.home) }}</b>
        <small v-if="match.status === 'closed'">{{ $t('Season ended · {time}', { time: formatTime(match.startTime) }) }}</small>
        <small v-else>{{ $t('Outright · Closes {time} · {left} left', { time: formatTime(match.startTime), left: formatLeft(match.startTime - store.now) }) }}</small>
      </div>
      <div v-else class="vs">
        <div class="t"><TeamLogo :name="match.home" :size="50" /><span>{{ $t(match.home) }}</span></div>
        <div class="mid">
          <template v-if="match.status === 'live' || finished">
            <small v-if="finished">{{ $t('FT') }}<template v-if="match.bo"> · BO{{ match.bo }}</template></small>
            <small v-else>{{ $t(match.period) }} {{ $t(match.clockLabel) }}<template v-if="match.bo"> · BO{{ match.bo }}</template></small>
            <b class="num">{{ match.score ? `${match.score[0]} - ${match.score[1]}` : 'VS' }}</b>
          </template>
          <template v-else>
            <small>{{ $t('Not started') }}</small>
            <small class="num">{{ formatTime(match.startTime) }}</small>
            <b>VS</b>
          </template>
        </div>
        <div class="t"><TeamLogo :name="match.away" :size="50" /><span>{{ $t(match.away) }}</span></div>
      </div>
      <button v-if="match.status === 'live' && hasTracker" class="live-tag on" @click="showTracker = !showTracker">
        <Icon name="tv" :size="14" /> {{ $t('Live tracker') }} <Icon :name="showTracker ? 'up' : 'down'" :size="12" />
      </button>
      <div v-else-if="!match.outright && !finished" class="live-tag"><Icon name="tv" :size="14" /> {{ $t('No live stream') }}</div>
    </div>

    <!-- 实时追踪（滚球）/ 技术统计（完场） -->
    <LiveTracker v-if="hasTracker && match.status === 'live' && showTracker" :match="match" />
    <LiveTracker v-else-if="hasTracker && finished" :match="match" stats-only />

    <!-- 比分统计：分节比分 + 进球时间线 -->
    <section v-if="match.periods?.length" class="card stats" :style="{ '--n': match.periods.length }">
      <div class="st-row head">
        <span>{{ finished ? $t('Result') : $t('Score') }}</span>
        <span v-for="p in match.periods" :key="p.label">{{ $t(p.label) }}</span>
      </div>
      <div v-for="(t, side) in [match.home, match.away]" :key="side" class="st-row">
        <span class="ellipsis">{{ $t(t) }}</span>
        <b v-for="p in match.periods" :key="p.label" class="num" :class="{ hi: p.score[side] > p.score[1 - side] }">{{ p.score[side] }}</b>
      </div>
      <div v-if="match.corners" class="counts">
        <span>{{ $t('Corners') }} <b class="num">{{ match.corners[0] }} - {{ match.corners[1] }}</b></span>
        <span>{{ $t('Bookings') }} <b class="num">{{ match.cards[0] }} - {{ match.cards[1] }}</b></span>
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
      <nav class="tabs no-scrollbar">
        <button v-for="t in tabs" :key="t.key" :class="{ on: tab === t.key }" @click="tab = t.key">{{ $t(t.key === 'hcpou' ? hcpTabLabel : t.label) }}</button>
        <button class="collapse" @click="toggleAll" :aria-label="$t('Toggle all')"><Icon :name="allClosed ? 'double-down' : 'double-up'" :size="16" /></button>
      </nav>
    </div>

    <div v-if="match.locked && !finished" class="locked-tip"><Icon name="lock" :size="14" /> {{ $t('Markets suspended, please wait') }}</div>

    <div v-if="!finished && match.status !== 'closed'" class="markets">
      <section v-for="mk in markets" :key="mk.id" class="card mk">
        <div class="mk-head" @click="toggle(mk.id)">
          <b>{{ $t(mk.name) }}</b>
          <button class="pin" :class="{ on: pinned.includes(mk.id) }" @click.stop="togglePin(mk.id)"><Icon name="top" :size="18" /></button>
        </div>
        <ScoreGrid v-if="mk.group === 'cs' && !collapsed.has(mk.id)" :match="match" :market="mk" />
        <template v-else-if="!collapsed.has(mk.id)">
          <div v-if="heads(mk).length" class="cols" :style="{ gridTemplateColumns: `repeat(${mk.cols}, 1fr)` }">
            <span v-for="h in heads(mk)" :key="h" class="ellipsis">
              <TeamLogo v-if="h === match.home || h === match.away" :name="h" :size="16" /> {{ $t(h) }}
            </span>
          </div>
          <div v-for="(ln, i) in mk.lines" :key="i" class="grid" :style="{ gridTemplateColumns: `repeat(${mk.cols}, 1fr)` }">
            <OddsButton v-for="s in ln.sels" :key="s.id" :match-id="match.id" :sel="s" :label="label(mk, s)" layout="row" :locked="match.locked" />
          </div>
        </template>
      </section>
      <div class="bottom-space" />
    </div>
  </div>
  <div v-else class="nf">
    <p>{{ $t('Match not found or finished') }}</p>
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
.st-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) repeat(var(--n), 46px);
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
.siblings button { display: grid; grid-template-columns: 1fr 92px 1fr; align-items: center; color: var(--text); width: 100%; padding: 15px 8px; gap: 6px; font-size: 13px; border-bottom: 1px solid var(--line); }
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
.lg {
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
  width: 110px;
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
  gap: 14px;
  padding: 8px 12px 0;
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
.mk {
  margin-bottom: 8px;
  padding: 0 8px 8px;
}
.mk-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 44px;
  font-size: 16px;
  border-left: 3px solid var(--primary);
  padding-left: 8px;
  margin-left: -8px;
  cursor: pointer;
}
.pin {
  color: var(--text-3);
  display: inline-flex;
}
.pin.on {
  color: var(--primary);
}
.cols {
  display: grid;
  gap: 6px;
  text-align: center;
  font-size: 13px;
  color: var(--text-2);
  padding: 2px 0 8px;
}
.cols span {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  gap: 4px;
}
.grid {
  display: grid;
  gap: 6px;
  margin-bottom: 6px;
}
.bottom-space {
  height: 80px;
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
