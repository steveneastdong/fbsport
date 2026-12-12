<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { racePositions, scoreAt } from '../mock/virtual'

// mode: football | race
const props = defineProps({
  mode: String,
  // 足球：当前轮比赛列表；赛马/赛狗：当前或下一场赛事
  matches: Array,
  race: Object,
  lastRace: Object,
  kickoff: Number, // 当前展示赛事开赛时间
  endAt: Number,
  nextKickoff: Number,
  cycle: Number,
  label: String,
  nextLabel: String,
})

// 用 rAF 驱动，让动画平滑
const now = ref(Date.now())
let raf
const loop = () => {
  now.value = Date.now()
  raf = requestAnimationFrame(loop)
}
onMounted(loop)
onBeforeUnmount(() => cancelAnimationFrame(raf))

const live = computed(() => props.kickoff && now.value >= props.kickoff && now.value < props.endAt)
const justEnded = computed(() => props.endAt && now.value >= props.endAt && now.value < props.endAt + 15000)
const remain = computed(() => Math.max(0, props.nextKickoff - now.value))
const remainText = computed(() => {
  const s = Math.ceil(remain.value / 1000)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}'${String(s % 60).padStart(2, '0')}"`
})
const ring = computed(() => {
  const c = 2 * Math.PI * 54
  return { c, off: c * (1 - remain.value / props.cycle) }
})

// 足球直播
const minute = computed(() => Math.min(90, Math.floor((now.value - props.kickoff) / 1000)))
const tickerIdx = computed(() => Math.floor(now.value / 6000) % (props.matches?.length || 1))
const ticker = computed(() => {
  const m = props.matches?.[tickerIdx.value]
  if (!m) return null
  const min = live.value ? minute.value : 90
  const sc = scoreAt(m, min)
  const goal = m.goals.some((g) => g.min <= min && min - g.min < 3)
  return { m, sc, goal, min }
})

// 赛马/赛狗
const COLORS = ['#e53935', '#f5f5f5', '#1e88e5', '#fdd835', '#43a047', '#212121', '#fb8c00', '#ec407a']
const raceProgress = computed(() => (props.race ? (now.value - props.race.kickoff) / (props.race.endAt - props.race.kickoff) : 0))
const positions = computed(() => (props.race ? racePositions(props.race, raceProgress.value) : []))
const leader = computed(() => {
  if (!positions.value.length) return []
  return positions.value
    .map((p, i) => ({ p, no: props.race.runners[i].no }))
    .sort((a, b) => b.p - a.p)
    .slice(0, 3)
    .map((x) => x.no)
})
const podium = computed(() => props.lastRace?.order.slice(0, 3) || [])
</script>

<template>
  <div class="screen" :class="mode">
    <!-- 足球 -->
    <template v-if="mode === 'football'">
      <div class="pitch">
        <i class="line mid" /><i class="circle" /><i class="box l" /><i class="box r" />
        <i v-if="live" class="ball" />
      </div>
      <template v-if="live || justEnded">
        <div v-if="ticker?.goal && live" class="goal">{{ $t('GOAL!') }}</div>
        <div class="ticker" v-if="ticker">
          <span class="ellipsis">{{ $t(ticker.m.home) }}</span>
          <b class="num">{{ ticker.sc[0] }} - {{ ticker.sc[1] }}</b>
          <span class="ellipsis">{{ $t(ticker.m.away) }}</span>
          <em :class="{ ft: !live }">{{ live ? ticker.min + "'" : $t('FT') }}</em>
        </div>
        <div class="tag">{{ $t(label) }} · {{ live ? $t('Live') : $t('Ended') }}</div>
      </template>
      <template v-else>
        <div class="count">
          <svg viewBox="0 0 120 120">
            <circle cx="60" cy="60" r="54" class="bg" />
            <circle cx="60" cy="60" r="54" class="fg" :stroke-dasharray="ring.c" :stroke-dashoffset="ring.off" />
          </svg>
          <b class="num">{{ remainText }}</b>
        </div>
        <div class="tag">{{ $t(nextLabel) }}</div>
      </template>
    </template>

    <!-- 赛马 / 赛狗 -->
    <template v-else>
      <div class="track">
        <div v-for="(r, i) in race?.runners || []" :key="r.no" class="lane">
          <span
            class="runner"
            :style="{ left: `calc(${(live ? positions[i] : 0) * 88}% + 2%)`, background: COLORS[r.no - 1], color: [2, 4].includes(r.no) ? '#222' : '#fff' }"
          >{{ r.no }}</span>
        </div>
        <i class="finish" />
      </div>
      <template v-if="live">
        <div class="ticker race">
          <span>{{ $t('Lead') }}</span>
          <b v-for="n in leader" :key="n" class="chip" :style="{ background: COLORS[n - 1], color: [2, 4].includes(n) ? '#222' : '#fff' }">{{ n }}</b>
          <em>{{ $t('{n}s', { n: Math.floor((now - race.kickoff) / 1000) }) }}</em>
        </div>
        <div class="tag">{{ $t(label) }} · {{ $t('Racing') }}</div>
      </template>
      <template v-else-if="justEnded && lastRace">
        <div class="podium">
          <div v-for="(n, k) in podium" :key="n" class="pod" :class="'p' + k">
            <b class="chip big" :style="{ background: COLORS[n - 1], color: [2, 4].includes(n) ? '#222' : '#fff' }">{{ n }}</b>
            <span>{{ $t(['1st', '2nd', '3rd'][k]) }}</span>
          </div>
        </div>
        <div class="tag">{{ $t(label) }} · {{ $t('Results') }}</div>
      </template>
      <template v-else>
        <div class="count">
          <svg viewBox="0 0 120 120">
            <circle cx="60" cy="60" r="54" class="bg" />
            <circle cx="60" cy="60" r="54" class="fg" :stroke-dasharray="ring.c" :stroke-dashoffset="ring.off" />
          </svg>
          <b class="num">{{ remainText }}</b>
        </div>
        <div class="tag">{{ $t(nextLabel) }}</div>
      </template>
    </template>
  </div>
</template>

<style scoped>
.screen {
  position: relative;
  height: 210px;
  border-radius: 10px;
  overflow: hidden;
  background: #0d3b1e;
  color: #fff;
}
.pitch {
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(90deg, #2e7d32 0 10%, #388e3c 10% 20%);
}
.pitch i {
  position: absolute;
  border: 2px solid rgba(255, 255, 255, 0.55);
}
.pitch .mid {
  left: 50%;
  top: 0;
  bottom: 0;
  border-width: 0 0 0 2px;
}
.pitch .circle {
  left: 50%;
  top: 50%;
  width: 60px;
  height: 60px;
  margin: -30px 0 0 -30px;
  border-radius: 50%;
}
.pitch .box {
  top: 28%;
  bottom: 28%;
  width: 12%;
}
.pitch .box.l {
  left: -2px;
}
.pitch .box.r {
  right: -2px;
}
.pitch .ball {
  width: 10px;
  height: 10px;
  border: 0;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 0 6px rgba(0, 0, 0, 0.5);
  animation: ball 9s ease-in-out infinite;
}
@keyframes ball {
  0% { left: 50%; top: 50%; }
  15% { left: 70%; top: 30%; }
  30% { left: 84%; top: 55%; }
  45% { left: 60%; top: 70%; }
  60% { left: 30%; top: 40%; }
  75% { left: 15%; top: 52%; }
  90% { left: 40%; top: 25%; }
  100% { left: 50%; top: 50%; }
}
.goal {
  position: absolute;
  top: 34%;
  left: 0;
  right: 0;
  text-align: center;
  font-size: 34px;
  font-weight: 900;
  font-style: italic;
  color: #ffd54f;
  text-shadow: 0 3px 10px rgba(0, 0, 0, 0.6);
  animation: pop 0.6s ease;
}
@keyframes pop {
  from { transform: scale(0.4); opacity: 0; }
}
.ticker {
  position: absolute;
  left: 30px;
  right: 30px;
  bottom: 14px;
  height: 34px;
  border-radius: 4px;
  background: rgba(10, 14, 30, 0.85);
  display: flex;
  align-items: center;
  gap: 10px;
  padding-left: 12px;
  font-size: 13px;
  overflow: hidden;
}
.ticker span {
  flex: 1;
  text-align: center;
}
.ticker b {
  font-size: 15px;
}
.ticker em {
  font-style: normal;
  align-self: stretch;
  display: flex;
  align-items: center;
  padding: 0 10px;
  background: #e53935;
  font-weight: 700;
}
.ticker em.ft {
  background: #555;
}
.ticker.race {
  justify-content: center;
  padding: 0 0 0 12px;
}
.ticker.race span {
  flex: 0;
  white-space: nowrap;
}
.ticker.race em {
  margin-left: auto;
}
.tag {
  position: absolute;
  top: 10px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(0, 0, 0, 0.5);
  padding: 3px 12px;
  border-radius: 12px;
  font-size: 12px;
  white-space: nowrap;
}
.count {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 120px;
  height: 120px;
  transform: translate(-50%, -46%);
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.55);
  border-radius: 50%;
}
.count svg {
  position: absolute;
  inset: 0;
  transform: rotate(-90deg);
}
.count .bg {
  fill: none;
  stroke: rgba(255, 255, 255, 0.12);
  stroke-width: 6;
}
.count .fg {
  fill: none;
  stroke: #4c6fff;
  stroke-width: 6;
  stroke-linecap: round;
  transition: stroke-dashoffset 0.3s linear;
}
.count b {
  font-size: 26px;
}
.race {
  background: #0d3b1e;
}
.screen.race {
  background: linear-gradient(180deg, #1b5e20, #2e7d32);
}
.track {
  position: absolute;
  inset: 38px 0 52px;
  display: flex;
  flex-direction: column;
  background: repeating-linear-gradient(180deg, #8d6e63 0 1px, transparent 1px 100%), #a1887f;
}
.dog .track,
.screen:not(.football) .track {
  background: #b08968;
}
.lane {
  flex: 1;
  position: relative;
  border-bottom: 1px dashed rgba(255, 255, 255, 0.35);
}
.runner {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 15px;
  height: 15px;
  border-radius: 50%;
  font-size: 10px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.5);
}
.finish {
  position: absolute;
  right: 6%;
  top: 0;
  bottom: 0;
  width: 6px;
  background: repeating-linear-gradient(180deg, #fff 0 5px, #111 5px 10px);
}
.chip {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
}
.chip.big {
  width: 40px;
  height: 40px;
  font-size: 20px;
  box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.6);
}
.podium {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 18px;
  padding-bottom: 30px;
}
.pod {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}
.pod.p0 {
  order: 2;
  margin-bottom: 26px;
}
.pod.p1 {
  order: 1;
  margin-bottom: 12px;
}
.pod.p2 {
  order: 3;
}
</style>
