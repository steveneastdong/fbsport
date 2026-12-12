<script setup>
import { computed, ref, watch } from 'vue'
import { useAppStore } from '../stores/app'
import { t } from '../i18n'
import {
  VR_SPORTS, VR_FOOTBALL_LEAGUES, FOOTBALL_CYCLE, FOOTBALL_LIVE, RACE,
  footballRoundNo, getFootballRound, roundLabel, raceNo, getRace, scoreAt,
} from '../mock/virtual'
import { hcpLabel, ouLabel } from '../mock/data'
import AppHeader from '../components/AppHeader.vue'
import Icon from '../components/Icon.vue'
import OddsButton from '../components/OddsButton.vue'
import TeamLogo from '../components/TeamLogo.vue'
import VrScreen from '../components/VrScreen.vue'

const store = useAppStore()
const sport = ref('football')
const leagueIdx = ref(0)
const screen = ref(true)
const picked = ref(null) // 选中的轮次/期号

const now = computed(() => store.now)
const isFoot = computed(() => sport.value === 'football')
const cycle = computed(() => (isFoot.value ? FOOTBALL_CYCLE : RACE[sport.value].cycle))
const live = computed(() => (isFoot.value ? FOOTBALL_LIVE : RACE[sport.value].live))
const cur = computed(() => (isFoot.value ? footballRoundNo(now.value) : raceNo(sport.value, now.value)))
const curLive = computed(() => now.value < cur.value * cycle.value + live.value)

const ROUND_COUNT = 10
const periods = computed(() =>
  Array.from({ length: ROUND_COUNT }, (_, k) => {
    const no = cur.value + k
    const kickoff = no * cycle.value
    return {
      no,
      kickoff,
      text: isFoot.value ? roundLabel(no) : `No. ${no % 1000000}`,
      state: k === 0 ? (curLive.value ? 'live' : 'done') : 'open',
    }
  }),
)
watch([sport, cur], () => {
  if (picked.value == null || picked.value < cur.value) picked.value = cur.value + (curLive.value ? 0 : 1)
}, { immediate: true })
watch(sport, () => (picked.value = cur.value + 1))
const selected = computed(() => periods.value.find((p) => p.no === picked.value) || periods.value[1])
const locked = computed(() => now.value >= selected.value.kickoff)

// 足球
const roundMatches = computed(() => (isFoot.value ? getFootballRound(leagueIdx.value, selected.value.no) : []))
const curRoundMatches = computed(() => (isFoot.value ? getFootballRound(leagueIdx.value, cur.value) : []))
function matchState(m) {
  if (now.value < m.kickoff) {
    const s = Math.ceil((m.kickoff - now.value) / 1000)
    return { text: `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`, score: null }
  }
  if (now.value < m.endAt) {
    const min = Math.floor((now.value - m.kickoff) / 1000)
    return { text: `${min}'`, score: scoreAt(m, min), live: true }
  }
  return { text: 'FT', score: m.final }
}

// 赛马 / 赛狗
const race = computed(() => (!isFoot.value ? getRace(sport.value, selected.value.no) : null))
const curRace = computed(() => (!isFoot.value ? getRace(sport.value, cur.value) : null))
const COLORS = ['#e53935', '#f5f5f5', '#1e88e5', '#fdd835', '#43a047', '#212121', '#fb8c00', '#ec407a']
const raceTab = ref('all')
const raceMarkets = computed(() => {
  if (!race.value) return []
  const ms = race.value.markets
  if (raceTab.value === 'win') return ms.filter((m) => m.id === 'winner')
  if (raceTab.value === 'place') return ms.filter((m) => m.id === 'place')
  if (raceTab.value === 'other') return ms.filter((m) => m.id === 'wodd' || m.id === 'wbig')
  return ms
})
const collapsed = ref(new Set())
function toggle(id) {
  const s = new Set(collapsed.value)
  s.has(id) ? s.delete(id) : s.add(id)
  collapsed.value = s
}

// 最近赛果
const history = computed(() => {
  const list = []
  for (let k = 1; k <= 5; k++) {
    const no = cur.value - (curLive.value ? k : k - 1)
    if (isFoot.value) list.push({ no, text: roundLabel(no), items: getFootballRound(leagueIdx.value, no).map((m) => `${t(m.home)} ${m.final[0]}-${m.final[1]} ${t(m.away)}`) })
    else list.push({ no, text: `No. ${no % 1000000}`, order: getRace(sport.value, no).order.slice(0, 3) })
  }
  return list
})
const showHistory = ref(false)
</script>

<template>
  <div class="vr">
    <AppHeader />

    <div class="sports">
      <button v-for="s in VR_SPORTS" :key="s.key" :class="{ on: sport === s.key }" @click="sport = s.key">
        <Icon :name="s.icon" :size="28" />
        <span>{{ $t(s.name) }}</span>
      </button>
    </div>

    <div class="leagues no-scrollbar">
      <template v-if="isFoot">
        <button v-for="(lg, i) in VR_FOOTBALL_LEAGUES" :key="lg.name" :class="{ on: leagueIdx === i }" @click="leagueIdx = i">{{ $t(lg.name) }}</button>
      </template>
      <button v-else class="on">{{ $t(RACE[sport].track) }}</button>
    </div>

    <div class="screen-wrap">
      <button class="switch-screen" :aria-label="$t('Toggle animation')" @click="screen = !screen">
        <Icon :name="screen ? 'eye-off' : 'eye'" :size="18" /> {{ $t('Live tracker') }}
      </button>
      <template v-if="screen">
      <VrScreen
        v-if="isFoot"
        mode="football"
        :matches="curRoundMatches"
        :kickoff="cur * cycle"
        :end-at="cur * cycle + live"
        :next-kickoff="(cur + 1) * cycle"
        :cycle="cycle"
        :label="t(roundLabel(cur))"
        :next-label="t(roundLabel(cur + 1))"
      />
      <VrScreen
        v-else
        mode="race"
        :race="curRace"
        :last-race="curRace"
        :kickoff="curRace.kickoff"
        :end-at="curRace.endAt"
        :next-kickoff="(cur + 1) * cycle"
        :cycle="cycle"
        :label="t(`No. ${cur % 1000000}`)"
        :next-label="t(`No. ${(cur + 1) % 1000000}`)"
      />
      </template>
    </div>

    <div class="periods no-scrollbar">
      <button v-for="p in periods" :key="p.no" :class="{ on: selected.no === p.no }" @click="picked = p.no">
        {{ $t(p.text) }}
        <i v-if="p.state === 'live'" class="bars"><b /><b /><b /></i>
        <small v-else-if="p.state === 'done'">{{ $t('Ended') }}</small>
      </button>
      <button class="hist" @click="showHistory = !showHistory">{{ $t('Results') }} <Icon :name="showHistory ? 'up' : 'down'" :size="12" /></button>
    </div>

    <div v-if="showHistory" class="history card">
      <router-link class="all-results" :to="{ path: '/results', query: { vr: sport } }">{{ $t('Results') }} ›</router-link>
      <div v-for="h in history" :key="h.no" class="h-row">
        <b>{{ $t(h.text) }}</b>
        <div v-if="h.items" class="h-items"><span v-for="t in h.items" :key="t">{{ t }}</span></div>
        <div v-else class="h-items race">
          <span v-for="(n, k) in h.order" :key="n"><i class="chip" :style="{ background: COLORS[n - 1], color: [2, 4].includes(n) ? '#222' : '#fff' }">{{ n }}</i>{{ $t(['1st', '2nd', '3rd'][k]) }}</span>
        </div>
      </div>
    </div>

    <!-- VR 足球 -->
    <div v-if="isFoot" class="list">
      <div v-for="m in roundMatches" :key="m.id" class="card vm">
        <div class="head">
          <Icon name="timer" :size="15" class="t-ic" :class="{ live: matchState(m).live }" />
          <span class="num" :class="{ live: matchState(m).live }">{{ matchState(m).text }}</span>
          <Icon name="video" :size="15" class="v-ic" />
          <span class="cols"><span>{{ $t('Handicap') }}</span><span>{{ $t('O/U') }}</span></span>
        </div>
        <div class="body">
          <div class="teams">
            <div class="team"><TeamLogo :name="m.home" /><span class="ellipsis">{{ $t(m.home) }}</span><b v-if="matchState(m).score" class="num">{{ matchState(m).score[0] }}</b></div>
            <div class="team"><TeamLogo :name="m.away" /><span class="ellipsis">{{ $t(m.away) }}</span><b v-if="matchState(m).score" class="num">{{ matchState(m).score[1] }}</b></div>
          </div>
          <div class="grid">
            <OddsButton :match-id="m.id" :sel="m.markets[0].lines[0].sels[0]" :label="t(hcpLabel(m.markets[0].lines[0].sels[0].line))" :locked="locked" />
            <OddsButton :match-id="m.id" :sel="m.markets[1].lines[0].sels[0]" :label="t('Over ' + ouLabel(m.markets[1].lines[0].sels[0].line))" :locked="locked" />
            <OddsButton :match-id="m.id" :sel="m.markets[0].lines[0].sels[1]" :label="t(hcpLabel(m.markets[0].lines[0].sels[1].line))" :locked="locked" />
            <OddsButton :match-id="m.id" :sel="m.markets[1].lines[0].sels[1]" :label="t('Under ' + ouLabel(m.markets[1].lines[0].sels[1].line))" :locked="locked" />
          </div>
        </div>
        <div v-for="market in m.markets.slice(2)" :key="market.id" class="win-row">
          <span>{{ $t(market.name) }}</span>
          <OddsButton v-for="(s, k) in market.lines[0].sels" :key="s.id" :match-id="m.id" :sel="s" :label="t(['Home', 'Draw', 'Away'][k])" layout="row" :locked="locked" />
        </div>
      </div>
    </div>

    <!-- VR 赛马 / 赛狗 -->
    <div v-else class="list">
      <div class="rtabs card">
        <button v-for="t in [{ k: 'all', l: 'All' }, { k: 'win', l: 'Win' }, { k: 'place', l: 'Place' }, { k: 'other', l: 'Odd/Even · O/U' }]" :key="t.k" :class="{ on: raceTab === t.k }" @click="raceTab = t.k">{{ $t(t.l) }}</button>
      </div>
      <div v-if="now >= race.endAt" class="result card">
        {{ $t('Results:') }}
        <span v-for="(n, k) in race.order.slice(0, 3)" :key="n"><i class="chip" :style="{ background: COLORS[n - 1], color: [2, 4].includes(n) ? '#222' : '#fff' }">{{ n }}</i>{{ $t(['1st', '2nd', '3rd'][k]) }}</span>
      </div>
      <section v-for="mk in raceMarkets" :key="mk.id" class="card mk">
        <div class="mk-head" @click="toggle(mk.id)">
          <b>{{ $t(mk.name) }}</b>
          <Icon :name="collapsed.has(mk.id) ? 'down' : 'up'" :size="16" />
        </div>
        <div v-if="!collapsed.has(mk.id)" class="runners" :class="{ two: mk.cols === 2 }">
          <template v-if="mk.cols === 1">
            <div v-for="s in mk.lines[0].sels" :key="s.id" class="runner">
              <i class="chip sq" :style="{ background: COLORS[s.runner - 1], color: [2, 4].includes(s.runner) ? '#222' : '#fff' }">{{ s.runner }}</i>
              <span class="rn">{{ $t(race.runners[s.runner - 1].name) }}</span>
              <OddsButton class="ro" :match-id="race.id" :sel="s" :locked="locked" layout="row" />
            </div>
          </template>
          <template v-else>
            <OddsButton v-for="s in mk.lines[0].sels" :key="s.id" :match-id="race.id" :sel="s" :label="t(s.name.replace(/^(Winner|Win) /, ''))" layout="row" :locked="locked" />
          </template>
        </div>
      </section>
    </div>
    <div class="bottom-space" />
  </div>
</template>

<style scoped>
.all-results { display: block; text-align: right; color: var(--primary); text-decoration: none; padding: 8px; }

.sports {
  display: flex;
  gap: 6px;
  padding: 6px 10px 10px;
  background: var(--card);
}
.sports button {
  width: 80px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  color: var(--text-2);
  font-size: 15px;
}
.sports button.on {
  color: var(--primary);
  font-weight: 700;
}
.leagues {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding: 12px 8px 8px;
}
.leagues button {
  flex-shrink: 0;
  height: 32px;
  padding: 0 12px;
  border-radius: 4px;
  background: var(--card);
  border: 1px solid var(--line);
  font-size: 15px;
}
.leagues button.on {
  background: var(--primary);
  color: #fff;
  border-color: var(--primary);
}
.screen-wrap {
  padding: 0 8px;
}
.periods {
  display: flex;
  overflow-x: auto;
  gap: 4px;
  padding: 8px 6px 0;
  background: var(--bg);
}
.periods button {
  flex-shrink: 0;
  height: 38px;
  padding: 0 10px;
  font-size: 14px;
  color: var(--text-2);
  border-bottom: 3px solid transparent;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.periods button.on {
  color: var(--primary);
  font-weight: 700;
  border-color: var(--primary);
}
.periods small {
  font-size: 11px;
  color: var(--text-3);
}
.periods .hist {
  position: sticky;
  right: 0;
  background: var(--card);
  margin-left: auto;
  color: var(--primary);
}
.bars {
  display: inline-flex;
  align-items: flex-end;
  gap: 1px;
  height: 12px;
}
.bars b {
  width: 2px;
  background: var(--primary);
  animation: eq 0.9s ease-in-out infinite;
}
.bars b:nth-child(2) {
  animation-delay: 0.2s;
}
.bars b:nth-child(3) {
  animation-delay: 0.4s;
}
@keyframes eq {
  0%, 100% { height: 4px; }
  50% { height: 12px; }
}
.history {
  margin: 8px 8px 0;
  padding: 8px 12px;
}
.h-row {
  display: flex;
  gap: 10px;
  padding: 6px 0;
  border-bottom: 1px solid var(--line);
  font-size: 12px;
}
.h-row b {
  flex-shrink: 0;
  width: 78px;
}
.h-items {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 10px;
  color: var(--text-2);
}
.h-items.race span {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}
.list {
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.vm {
  padding: 10px 12px;
}
.head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-2);
}
.t-ic.live,
.head .live {
  color: #e53935;
  font-weight: 700;
}
.v-ic {
  color: #e53935;
  margin-right: auto;
}
.cols {
  width: 52%;
  display: grid;
  grid-template-columns: 1fr 1fr;
  text-align: center;
  color: var(--text-3);
  font-size: 12px;
}
.body {
  display: flex;
  gap: 8px;
  margin-top: 6px;
}
.teams {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.team {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 46px;
  font-size: 15px;
  font-weight: 600;
}
.team span.ellipsis {
  flex: 1;
}
.team b {
  font-size: 16px;
}
.grid {
  width: 52%;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.switch-screen { font-size: 12px; color: var(--text-2); display: flex; gap: 6px; align-items: center; padding: 5px; }
.win-row :deep(.odds.row) { flex-direction: column; padding: 4px; gap: 0; }
.win-row {
  display: grid;
  grid-template-columns: 64px repeat(3,minmax(0,1fr));
  gap: 6px;
  align-items: center;
  margin-top: 6px;
  font-size: 12px;
  color: var(--text-3);
}
.rtabs {
  display: flex;
  padding: 6px;
  gap: 4px;
}
.rtabs button {
  flex: 1;
  height: 32px;
  border-radius: 6px;
  color: var(--text-2);
  font-size: 15px;
}
.rtabs button.on {
  color: var(--text);
  font-weight: 700;
  background: var(--cell);
}
.result {
  padding: 10px 12px;
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  font-weight: 600;
}
.result span {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}
.mk {
  padding: 0 10px 10px;
}
.mk-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 42px;
  font-size: 16px;
  border-left: 3px solid var(--primary);
  margin-left: -10px;
  padding-left: 10px;
  color: var(--text-3);
  cursor: pointer;
}
.mk-head b {
  color: var(--text);
}
.runners {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.runners.two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.runner {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--cell);
  border-radius: 6px;
  padding-left: 10px;
}
.rn {
  flex: 1;
  font-size: 14px;
  color: var(--text-2);
}
.ro {
  width: 110px;
}
.chip {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 800;
  font-style: normal;
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.1);
}
.chip.sq {
  border-radius: 4px;
}
.bottom-space {
  height: 80px;
}
</style>
