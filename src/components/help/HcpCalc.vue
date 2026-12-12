<script setup>
import { computed, ref } from 'vue'
import { ahResult } from '../../mock/engine'
import { hcpLabel, ouLabel } from '../../mock/data'
import { t } from '../../i18n'

// 让球 / 大小 结算计算器
const kind = ref('hcp') // hcp | ou
const side = ref('home') // home/away 或 over/under
const line = ref(-0.25)
const score = ref([1, 1])
const base = ref([0, 0]) // 足球滚球：投注时比分
const live = ref(false)
const stake = ref(100)
const odds = ref(1.9)

const LINES = computed(() =>
  kind.value === 'hcp' ? Array.from({ length: 25 }, (_, i) => -3 + i * 0.25) : Array.from({ length: 19 }, (_, i) => 0.5 + i * 0.25),
)
function setKind(k) {
  kind.value = k
  side.value = k === 'hcp' ? 'home' : 'over'
  line.value = k === 'hcp' ? -0.25 : 2.5
}
function step(which, i, d) {
  const r = which === 'base' ? base : score
  r.value = r.value.map((x, j) => (j === i ? Math.max(0, Math.min(9, x + d)) : x))
}

const v = (L) => {
  const [h, a] = score.value
  if (kind.value === 'ou') return (side.value === 'over' ? 1 : -1) * (h + a - L)
  const [bh, ba] = live.value ? base.value : [0, 0]
  const d = h - bh - (a - ba)
  return (side.value === 'home' ? d : -d) + L
}
// 对应选项的盘口线：客队为主队线取反
const myLine = computed(() => (kind.value === 'hcp' && side.value === 'away' ? -line.value : line.value))
const quarter = computed(() => Math.abs(Math.round(myLine.value * 4)) % 2 === 1)
const halves = computed(() => (quarter.value ? [myLine.value - 0.25, myLine.value + 0.25] : [myLine.value]))
const result = computed(() => ahResult(v(myLine.value)))
const RES = { win: ['Won', 'win'], half_win: ['Half Won', 'win'], push: ['Push', ''], half_lose: ['Half Lost', 'lose'], lose: ['Lost', 'lose'] }
const payout = computed(() => {
  const s = Number(stake.value) || 0
  const o = Number(odds.value) || 1
  return { win: s * o, half_win: (s * (1 + o)) / 2, push: s, half_lose: s / 2, lose: 0 }[result.value]
})
const fmtLine = (L) => (kind.value === 'hcp' ? hcpLabel(L) : ouLabel(L))
const pick = computed(() => (kind.value === 'hcp' ? (side.value === 'home' ? 'Home' : 'Away') : side.value === 'over' ? 'Over' : 'Under'))
const explain = computed(() => {
  const [a, b] = halves.value.map((L) => `<b>${fmtLine(L)} (${t(RES[ahResult(v(L))][0])})</b>`)
  return t('Quarter line: your stake is split in two and settled on {a} and {b} separately.', { a, b })
})
</script>

<template>
  <div class="calc">
    <div class="seg">
      <button :class="{ on: kind === 'hcp' }" @click="setKind('hcp')">{{ $t('Handicap') }}</button>
      <button :class="{ on: kind === 'ou' }" @click="setKind('ou')">{{ $t('Over/Under') }}</button>
    </div>
    <div class="row">
      <label>{{ $t('Bet on') }}</label>
      <div class="seg sm">
        <template v-if="kind === 'hcp'">
          <button :class="{ on: side === 'home' }" @click="side = 'home'">{{ $t('Home') }}</button>
          <button :class="{ on: side === 'away' }" @click="side = 'away'">{{ $t('Away') }}</button>
        </template>
        <template v-else>
          <button :class="{ on: side === 'over' }" @click="side = 'over'">{{ $t('Over') }}</button>
          <button :class="{ on: side === 'under' }" @click="side = 'under'">{{ $t('Under') }}</button>
        </template>
      </div>
    </div>
    <div class="row">
      <label>{{ $t(kind === 'hcp' ? 'Home line' : 'Line') }}</label>
      <select v-model.number="line" :aria-label="$t('Line')">
        <option v-for="L in LINES" :key="L" :value="L">{{ fmtLine(L) }}</option>
      </select>
    </div>
    <div v-if="kind === 'hcp'" class="row">
      <label>{{ $t('In-play bet') }}</label>
      <label class="sw"><input v-model="live" type="checkbox" /> {{ $t('Score at bet time') }}</label>
    </div>
    <div v-if="kind === 'hcp' && live" class="row">
      <label>{{ $t('Score at bet') }}</label>
      <div class="score">
        <span class="st"><button @click="step('base', 0, -1)">−</button><b class="num">{{ base[0] }}</b><button @click="step('base', 0, 1)">+</button></span>
        <i>:</i>
        <span class="st"><button @click="step('base', 1, -1)">−</button><b class="num">{{ base[1] }}</b><button @click="step('base', 1, 1)">+</button></span>
      </div>
    </div>
    <div class="row">
      <label>{{ $t('Final score') }}</label>
      <div class="score">
        <span class="st"><button @click="step('score', 0, -1)">−</button><b class="num">{{ score[0] }}</b><button @click="step('score', 0, 1)">+</button></span>
        <i>:</i>
        <span class="st"><button @click="step('score', 1, -1)">−</button><b class="num">{{ score[1] }}</b><button @click="step('score', 1, 1)">+</button></span>
      </div>
    </div>
    <div class="row">
      <label>{{ $t('Stake / Odds') }}</label>
      <div class="pair">
        <input v-model.number="stake" type="number" min="0" :aria-label="$t('Stake')" />
        <input v-model.number="odds" type="number" min="1.01" step="0.01" :aria-label="$t('Odds')" />
      </div>
    </div>
    <div class="out">
      <div>
        <small>{{ $t(pick) }} {{ fmtLine(myLine) }}</small>
        <b :class="RES[result][1]">{{ $t(RES[result][0]) }}</b>
      </div>
      <div class="r">
        <small>{{ $t('Payout (incl. stake)') }}</small>
        <b class="num">¥ {{ payout.toFixed(2) }}</b>
      </div>
    </div>
    <p v-if="quarter" class="explain" v-html="explain" />
  </div>
</template>

<style scoped>
.calc {
  margin-top: 10px;
  padding: 12px;
  border-radius: 12px;
  background: var(--cell);
  font-size: 13px;
}
.seg {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
  padding: 3px;
  border-radius: 10px;
  background: var(--card);
}
.seg button {
  height: 30px;
  border-radius: 8px;
  color: var(--text-2);
}
.seg button.on {
  background: var(--primary);
  color: #fff;
}
.seg.sm {
  width: 150px;
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 10px;
}
.row > label {
  color: var(--text-2);
}
select,
input[type='number'] {
  height: 32px;
  border: 0;
  border-radius: 8px;
  padding: 0 8px;
  background: var(--card);
  color: var(--text);
  font-size: 13px;
}
select {
  width: 150px;
}
.pair {
  display: flex;
  gap: 6px;
}
.pair input {
  width: 72px;
}
.sw {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--text);
}
.score {
  display: flex;
  align-items: center;
  gap: 6px;
}
.st {
  display: flex;
  align-items: center;
  border-radius: 8px;
  background: var(--card);
}
.st button {
  width: 28px;
  height: 30px;
  color: var(--primary);
  font-size: 16px;
}
.st b {
  width: 18px;
  text-align: center;
}
.out {
  display: flex;
  justify-content: space-between;
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--card);
}
.out div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.out .r {
  text-align: right;
}
.out small {
  color: var(--text-3);
  font-size: 11px;
}
.out b {
  font-size: 18px;
}
.win {
  color: #19b26b;
}
.lose {
  color: #f04848;
}
.explain {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-2);
}
.explain b {
  font-weight: 600;
}
</style>
