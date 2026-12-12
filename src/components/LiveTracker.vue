<script setup>
// 实时追踪：足球类显示球场动画 + 技术统计，篮球类显示球馆动画 + 投篮统计；完场只显示统计
import { computed } from 'vue'
import { useAppStore } from '../stores/app'
import { trackerAt } from '../mock/engine'
import { t } from '../i18n'

const props = defineProps({ match: Object, statsOnly: Boolean })
const store = useAppStore()
const tr = computed(() => trackerAt(props.match.id, store.now))

const STATE_TEXT = {
  safe: 'In Possession',
  attack: 'Attack',
  dangerous: 'Dangerous Attack',
  shot_on: 'Shot on Target',
  shot_off: 'Shot off Target',
  goal: 'GOAL!',
  corner: 'Corner',
  yellow: 'Yellow Card',
  red: 'Red Card',
  kickoff: 'Kick-off',
  score: 'Scores',
  break: 'Break',
  pre: 'Not started',
  ended: 'Full Time',
}
const team = (side) => (side === 0 ? props.match.home : side === 1 ? props.match.away : '')
const banner = computed(() => {
  const s = tr.value?.state
  if (!s) return ''
  if (s.key === 'break') return t(props.match.period || 'Break')
  return [team(s.side) && t(team(s.side)), t(STATE_TEXT[s.key])].filter(Boolean).join(' · ')
})
const hot = computed(() => ['goal', 'red', 'score'].includes(tr.value?.state.key))

// 场地样式
const SURFACE = { 12: 'ice', 10: 'indoor', 21: 'indoor', 11: 'court', 20: 'pool' }
const surface = computed(() => (tr.value?.kind === 'basket' ? SURFACE[props.match.sportId] || 'wood' : SURFACE[props.match.sportId] || 'grass'))

// 进攻方半场高亮（危险进攻 / 射门更深）
const zone = computed(() => {
  const s = tr.value?.state
  if (!s || s.side == null || ['break', 'kickoff', 'pre', 'ended'].includes(s.key)) return null
  const deep = ['dangerous', 'shot_on', 'shot_off', 'goal', 'corner', 'score'].includes(s.key)
  const w = deep ? 30 : 50
  return { x: s.side === 0 ? 100 - w : 0, w, side: s.side }
})

const ROWS = {
  football: [
    ['attacks', 'Attacks'],
    ['dangerous', 'Dangerous Attacks'],
    ['possession', 'Possession %'],
    ['shotsOn', 'Shots on Target'],
    ['shotsOff', 'Shots off Target'],
    ['corners', 'Corners'],
    ['yellow', 'Yellow Cards'],
    ['red', 'Red Cards'],
  ],
  basket: [
    ['threes', '3-Pointers Made'],
    ['twos', '2-Pointers Made'],
    ['freeThrows', 'Free Throws Made'],
    ['maxLead', 'Biggest Lead'],
  ],
}
const rows = computed(() => (tr.value ? ROWS[tr.value.kind].filter(([k]) => tr.value.stats[k]) : []))
const pct = (v) => {
  const s = v[0] + v[1]
  return s ? (v[0] / s) * 100 : 50
}
const ICON = { goal: '⚽', corner: '🚩', yellow: '🟨', red: '🟥' }
</script>

<template>
  <section v-if="tr" class="card trk">
    <template v-if="!statsOnly">
      <div class="banner" :class="{ hot, away: tr.state.side === 1, home: tr.state.side === 0 }">{{ banner }}</div>
      <svg class="field" :class="surface" viewBox="0 0 100 64" preserveAspectRatio="none">
        <rect x="0" y="0" width="100" height="64" class="bg" />
        <g v-if="surface === 'grass'" class="stripes"><rect v-for="i in 5" :key="i" :x="(i - 1) * 20" y="0" width="10" height="64" /></g>
        <rect v-if="zone" :x="zone.x" y="0" :width="zone.w" height="64" class="zone" :class="zone.side ? 'a' : 'h'" />
        <g class="lines">
          <rect x="1.5" y="1.5" width="97" height="61" />
          <line x1="50" y1="1.5" x2="50" y2="62.5" />
          <circle cx="50" cy="32" :r="tr.kind === 'basket' ? 6 : 8" />
          <template v-if="tr.kind === 'football'">
            <rect x="1.5" y="16" width="14" height="32" />
            <rect x="84.5" y="16" width="14" height="32" />
            <rect x="1.5" y="25" width="5" height="14" />
            <rect x="93.5" y="25" width="5" height="14" />
            <rect x="0" y="28" width="1.5" height="8" class="goal" />
            <rect x="98.5" y="28" width="1.5" height="8" class="goal" />
          </template>
          <template v-else>
            <path d="M1.5 6 H12 A26 26 0 0 1 12 58 H1.5" />
            <path d="M98.5 6 H88 A26 26 0 0 0 88 58 H98.5" />
            <rect x="1.5" y="24" width="18" height="16" />
            <rect x="80.5" y="24" width="18" height="16" />
            <circle cx="5.5" cy="32" r="1.6" class="hoop" />
            <circle cx="94.5" cy="32" r="1.6" class="hoop" />
          </template>
        </g>
        <g class="ball" :style="{ transform: `translate(${tr.ball.x}px, ${tr.ball.y * 0.64}px)` }">
          <circle r="3.2" class="halo" :class="{ hot }" />
          <circle r="1.5" class="dot" />
        </g>
      </svg>
      <div v-if="tr.events.length" class="evs no-scrollbar">
        <span v-for="(e, i) in tr.events" :key="i" :class="e.side ? 'a' : 'h'">{{ ICON[e.type] }} {{ e.min }}' {{ $t(team(e.side)) }}</span>
      </div>
    </template>
    <div class="stats">
      <div class="st-head">
        <span class="h">{{ $t(match.home) }}</span>
        <b>{{ $t('Match Stats') }}</b>
        <span class="a">{{ $t(match.away) }}</span>
      </div>
      <div v-for="[k, name] in rows" :key="k" class="st">
        <div class="st-top">
          <b class="num">{{ tr.stats[k][0] }}</b>
          <span>{{ $t(name) }}</span>
          <b class="num">{{ tr.stats[k][1] }}</b>
        </div>
        <div class="bar">
          <i class="h" :style="{ width: pct(tr.stats[k]) + '%' }" />
          <i class="a" :style="{ width: 100 - pct(tr.stats[k]) + '%' }" />
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.trk {
  margin: 10px 12px 0;
  padding: 10px 12px 12px;
  --home: #4c6fff;
  --away: #f5a623;
}
.banner {
  text-align: center;
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 8px;
  min-height: 18px;
  transition: color 0.3s;
}
.banner.home {
  color: var(--home);
}
.banner.away {
  color: var(--away);
}
.banner.hot {
  animation: pulse 0.8s ease-in-out infinite alternate;
}
@keyframes pulse {
  to {
    transform: scale(1.08);
  }
}
.field {
  display: block;
  width: 100%;
  aspect-ratio: 100 / 58;
  border-radius: 8px;
  overflow: hidden;
}
.field .bg {
  fill: #2f8f46;
}
.field .stripes rect {
  fill: rgba(255, 255, 255, 0.05);
}
.field.ice .bg {
  fill: #e9f2fa;
}
.field.indoor .bg {
  fill: #3b6fb6;
}
.field.wood .bg {
  fill: #c98d4f;
}
.field.court .bg {
  fill: #4f8fc9;
}
.field.pool .bg {
  fill: #2e86c1;
}
.lines * {
  fill: none;
  stroke: rgba(255, 255, 255, 0.75);
  stroke-width: 0.4;
  vector-effect: non-scaling-stroke;
}
.field.ice .lines * {
  stroke: #d0463b;
}
.lines .goal {
  fill: rgba(255, 255, 255, 0.6);
}
.lines .hoop {
  stroke: #ff6b2c;
}
.zone {
  transition: all 0.6s;
}
.zone.h {
  fill: rgba(76, 111, 255, 0.28);
}
.zone.a {
  fill: rgba(245, 166, 35, 0.3);
}
.ball {
  transition: transform 1.2s ease-in-out;
}
.ball .dot {
  fill: #fff;
  stroke: #222;
  stroke-width: 0.3;
}
.field.ice .ball .dot {
  fill: #111;
}
.ball .halo {
  fill: rgba(255, 255, 255, 0.25);
}
.ball .halo.hot {
  fill: rgba(255, 214, 0, 0.55);
}
.evs {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  margin-top: 8px;
  font-size: 12px;
  white-space: nowrap;
  color: var(--text-2);
}
.evs .h {
  color: var(--home);
}
.evs .a {
  color: var(--away);
}
.stats {
  margin-top: 10px;
}
.st-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  margin-bottom: 6px;
}
.st-head .h,
.st-head .a {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.st-head .h {
  color: var(--home);
}
.st-head .a {
  color: var(--away);
  text-align: right;
}
.st {
  margin-top: 6px;
}
.st-top {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-2);
}
.st-top b {
  color: var(--text);
  min-width: 28px;
}
.st-top b:last-child {
  text-align: right;
}
.bar {
  display: flex;
  gap: 3px;
  height: 4px;
  margin-top: 3px;
}
.bar i {
  border-radius: 2px;
  transition: width 0.6s;
}
.bar .h {
  background: var(--home);
}
.bar .a {
  background: var(--away);
}
</style>
