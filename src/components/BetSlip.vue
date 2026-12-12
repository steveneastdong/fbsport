<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useAppStore, MIN_STAKE, MAX_STAKE, systemOptions, sysLabel } from '../stores/app'
import { formatDateTime, formatMoney, formatOdds } from '../utils/odds'
import { t } from '../i18n'
import Icon from './Icon.vue'

const store = useAppStore()
const mode = ref('single') // single | parlay
const parlayStake = reactive({}) // 串关方式 key → 每注金额
const pfocus = ref('') // 当前输入的串关方式
const focus = ref(0) // 单关时当前输入的选项下标
const keypad = ref(true)
const submitting = ref(false)
const error = ref('')

const parlayOdds = computed(() => Math.round(store.slip.reduce((a, b) => a * b.odds, 1) * 100) / 100)
// 串关方式：N串1 + 复式（2串1×C、…、N串M）
const sysOpts = computed(() => systemOptions(store.slip.length))
const optReturn = (o) => o.combos.reduce((a, c) => a + c.reduce((x, i) => x * store.slip[i].odds, 1), 0) // 每注 1 元全中时的返还
const showSystem = ref(false)
const visibleOpts = computed(() => sysOpts.value.filter((o, i) => i === 0 || showSystem.value || Number(parlayStake[o.key]) > 0))
function optTitle(o) {
  const l = sysLabel(o, store.slip.length)
  return t(l.key, l.params) + (l.times ? ` ×${l.times}` : '')
}
const fmt = (o) => formatOdds(o, store.settings.oddsFormat)
const maxStake = computed(() => Math.min(MAX_STAKE, Math.floor(store.balance)))

watch(
  () => store.slip.length,
  (n, o) => {
    if (n > (o || 0)) focus.value = n - 1
    if (!store.canParlay) mode.value = 'single'
    else if (n > o && o >= 1) mode.value = 'parlay'
    if (focus.value >= n) focus.value = Math.max(0, n - 1)
    // 腿数变化后组合不同，清空串关金额，默认输入 N串1
    for (const k of Object.keys(parlayStake)) delete parlayStake[k]
    pfocus.value = String(n)
    if (n < 3) showSystem.value = false
    error.value = ''
  },
)
watch(
  () => store.slipOpen,
  (v) => {
    if (v) {
      keypad.value = true
      error.value = ''
    }
  },
)

const currentValue = computed({
  get: () => (mode.value === 'parlay' ? parlayStake[pfocus.value] ?? '' : store.slip[focus.value]?.stake ?? ''),
  set: (v) => {
    if (mode.value === 'parlay') parlayStake[pfocus.value] = v
    else if (store.slip[focus.value]) store.slip[focus.value].stake = v
  },
})

// 快捷金额：侧边菜单里单关 / 串关分别设置
const quickAmounts = computed(() => store.settings[mode.value === 'parlay' ? 'quickParlay' : 'quickSingle'])

function press(k) {
  error.value = ''
  let v = String(currentValue.value || '')
  if (k === 'del') v = v.slice(0, -1)
  else if (k === 'max') v = String(maxStake.value)
  else if (k === '.') {
    if (!v.includes('.')) v = (v || '0') + '.'
  } else if (typeof k === 'object') {
    v = String(Math.min(maxStake.value, (Number(v) || 0) + k.add))
  } else {
    if (v.includes('.') && v.split('.')[1].length >= 2) return
    v = v === '0' ? String(k) : v + k
    if (Number(v) > maxStake.value) v = String(maxStake.value)
  }
  currentValue.value = v
}

const unitOf = (o) => Number(parlayStake[o.key]) || 0
const totalStake = computed(() =>
  mode.value === 'parlay' ? sysOpts.value.reduce((a, o) => a + unitOf(o) * o.count, 0) : store.slip.reduce((a, b) => a + (Number(b.stake) || 0), 0),
)
const potential = computed(() =>
  mode.value === 'parlay'
    ? sysOpts.value.reduce((a, o) => a + unitOf(o) * optReturn(o), 0)
    : store.slip.reduce((a, b) => a + (Number(b.stake) || 0) * (b.reserve ? b.target : b.odds), 0),
)
// 预约投注
function toggleReserve(it) {
  it.reserve = !it.reserve
  if (it.reserve) it.target = Math.round((it.odds + 0.05) * 100) / 100
}
function step(it, d) {
  it.target = Math.max(Math.round((it.odds + 0.01) * 100) / 100, Math.round((it.target + d * 0.01) * 100) / 100)
}
const actionWord = computed(() => {
  if (mode.value === 'parlay') return 'Place Bet'
  const staked = store.slip.filter((x) => Number(x.stake) > 0)
  if (staked.length && staked.every((x) => x.reserve)) return 'Reserve'
  if (staked.some((x) => x.reserve)) return 'Bet & Reserve'
  return 'Place Bet'
})
const balanceText = computed(() => {
  const m = formatMoney(store.balance)
  return `${m.int}.${m.dec}`
})

function submit() {
  if (!totalStake.value || submitting.value) return
  submitting.value = true
  error.value = ''
  // 模拟接口确认延迟
  setTimeout(() => {
    const res = store.placeBets(mode.value, { ...parlayStake })
    submitting.value = false
    if (res.ok) {
      for (const k of Object.keys(parlayStake)) delete parlayStake[k]
      store.showToast(res.message, res.params)
    } else error.value = t(res.message, res.params)
  }, 900)
}
</script>

<template>
  <!-- 收起状态：底部投注单入口 -->
  <transition name="slide-up">
    <div v-if="store.slip.length && !store.slipOpen" class="bar" @click="store.slipOpen = true">
      <span class="badge">{{ store.slip.length }}</span>
      <span class="bar-title">{{ $t('Bet Slip') }}</span>
      <span class="bar-sub" v-if="store.slip.length > 1 && store.canParlay">{{ $t('Parlay @{odds}', { odds: fmt(parlayOdds) }) }}</span>
      <Icon name="up" :size="18" class="bar-arrow" />
    </div>
  </transition>

  <transition name="fade">
    <div v-if="store.slipOpen" class="mask" @click="store.slipOpen = false" />
  </transition>
  <transition name="slide-up">
    <div v-if="store.slipOpen" class="sheet">
      <button class="close" @click="store.slipOpen = false"><Icon name="close" :size="16" /></button>
      <div class="sh-head">
        <span class="badge">{{ store.slip.length }}</span>
        <b>{{ $t('Bet Slip') }}</b>
        <span class="bal">{{ $t('Balance: CNY {amount}', { amount: balanceText }) }}</span>
      </div>

      <div v-if="store.slip.length > 1" class="modes">
        <button :class="{ on: mode === 'single' }" @click="mode = 'single'">{{ $t('Single') }}</button>
        <button :class="{ on: mode === 'parlay' }" :disabled="!store.canParlay" @click="mode = 'parlay'">
          {{ $t('Parlay') }} <small v-if="!store.canParlay">{{ $t('(same match)') }}</small>
        </button>
      </div>

      <div class="list no-scrollbar">
        <div v-for="(it, i) in store.slip" :key="it.selId" class="item" :class="{ focus: mode === 'single' && focus === i }" @click="focus = i; keypad = true">
          <div class="row1">
            <b class="ellipsis">{{ $t(it.label) }}</b>
            <span v-if="it.closed" class="closed">{{ $t('Suspended') }}</span>
            <span v-else class="odds num" :class="store.now - (it.trendAt || 0) < 3000 ? it.trend : ''">@{{ fmt(it.odds) }}</span>
          </div>
          <div class="mkt">{{ $t(it.marketName) }} <span class="fmt">[{{ $t({ eu: 'Decimal', hk: 'Hong Kong', my: 'Malay', id: 'Indonesian', us: 'American' }[store.settings.oddsFormat]) }}]</span><span v-if="it.live" class="live">{{ $t('In-Play') }}</span></div>
          <div class="sub">{{ $t(it.matchName) }}</div>
          <div class="sub">{{ $t(it.league) }}</div>
          <div class="sub row-between">
            <span>{{ formatDateTime(it.startTime) }}</span>
            <button class="trash" @click.stop="store.removeSelection(it.selId)"><Icon name="trash" :size="16" /></button>
          </div>
          <div v-if="mode === 'single'" class="input-row">
            <div class="input" :class="{ active: focus === i }">
              <span class="cur">CNY</span>
              <span class="val num" :class="{ ph: !it.stake }">{{ it.stake || $t('Limit {min}-{max}', { min: MIN_STAKE, max: maxStake.toLocaleString() }) }}</span>
              <i v-if="focus === i" class="caret" />
              <span class="win" v-if="it.stake && !it.reserve">{{ $t('To Win {amount}', { amount: (it.stake * it.odds - it.stake).toFixed(2) }) }}</span>
              <button v-if="it.reservable" class="rsv" @click.stop="toggleReserve(it)">{{ it.reserve ? $t('Cancel reserve') : $t('+Reserve') }}</button>
            </div>
            <div v-if="it.reserve" class="stepper" @click.stop>
              <span>@</span>
              <button @click="step(it, -1)">−</button>
              <b class="num">{{ it.target.toFixed(2) }}</b>
              <button @click="step(it, 1)">+</button>
            </div>
          </div>
          <div v-if="mode === 'single' && it.reserve" class="rsv-tip">
            {{ $t('Fills automatically when odds reach {odds}, valid for 30 min', { odds: it.target.toFixed(2) }) }}
            <span v-if="it.stake">· {{ $t('To Win {amount}', { amount: (it.stake * it.target - it.stake).toFixed(2) }) }}</span>
          </div>
        </div>

        <template v-if="mode === 'parlay'">
          <div v-for="o in visibleOpts" :key="o.key" class="item sys" :class="{ focus: pfocus === o.key }" @click="pfocus = o.key; keypad = true">
            <div class="row1">
              <b>{{ optTitle(o) }}</b>
              <span v-if="o.count === 1" class="odds num">@{{ fmt(parlayOdds) }}</span>
              <span v-else class="cnt">{{ $t('{n} bets', { n: o.count }) }}</span>
            </div>
            <div class="input" :class="{ active: pfocus === o.key }">
              <span class="cur">CNY</span>
              <span class="val num" :class="{ ph: !parlayStake[o.key] }">{{ parlayStake[o.key] || (o.count > 1 ? $t('Per bet {min}-{max}', { min: MIN_STAKE, max: maxStake.toLocaleString() }) : $t('Limit {min}-{max}', { min: MIN_STAKE, max: maxStake.toLocaleString() })) }}</span>
              <i v-if="pfocus === o.key" class="caret" />
              <span class="win" v-if="unitOf(o)">
                <template v-if="o.count > 1">{{ $t('Total {amount}', { amount: (unitOf(o) * o.count).toFixed(2) }) }} · </template>{{ $t('Max win {amount}', { amount: (unitOf(o) * (optReturn(o) - o.count)).toFixed(2) }) }}
              </span>
            </div>
          </div>
          <button v-if="sysOpts.length > 1" class="sys-toggle" @click="showSystem = !showSystem">
            {{ showSystem ? $t('Hide system bets') : $t('System bets ({n})', { n: sysOpts.length - 1 }) }} <Icon :name="showSystem ? 'up' : 'down'" :size="12" />
          </button>
        </template>
      </div>

      <div v-if="error" class="error">{{ error }}</div>

      <div v-if="keypad" class="pad">
        <div class="quick">
          <button v-for="(q, i) in quickAmounts" :key="i" @click="press({ add: q })">+{{ q }}</button>
        </div>
        <div class="keys">
          <button @click="press(1)">1</button><button @click="press(2)">2</button><button @click="press(3)">3</button>
          <button class="fn" @click="press('max')">{{ $t('Max') }}</button>
          <button @click="press(4)">4</button><button @click="press(5)">5</button><button @click="press(6)">6</button>
          <button class="fn tall" @click="press('del')"><Icon name="backspace" :size="20" /></button>
          <button @click="press(7)">7</button><button @click="press(8)">8</button><button @click="press(9)">9</button>
          <button @click="press('.')">.</button><button @click="press(0)">0</button><button @click="press('00')">00</button>
          <button class="fn" @click="keypad = false"><Icon name="keyboard" :size="20" /></button>
        </div>
      </div>

      <div class="actions">
        <button class="ghost" @click="store.clearSlip()">{{ $t('Clear All') }}</button>
        <button class="primary" :disabled="!totalStake || submitting" @click="submit">
          <template v-if="submitting">{{ $t('Confirming…') }}</template>
          <template v-else-if="totalStake">
            {{ $t(actionWord) }} ¥{{ totalStake.toFixed(2) }}
            <small>{{ $t('To Win ¥{amount}', { amount: (potential - totalStake).toFixed(2) }) }}</small>
          </template>
          <template v-else>{{ $t(actionWord) }}</template>
        </button>
      </div>
    </div>
  </transition>
</template>

<style scoped>
.item.sys .cnt {
  font-size: 12px;
  color: var(--text-3);
}
.sys-toggle {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 100%;
  padding: 8px 0 2px;
  font-size: 13px;
  color: var(--primary);
}
.bar {
  position: fixed;
  left: 50%;
  transform: translateX(-50%);
  bottom: calc(12px + var(--safe-bottom));
  width: calc(min(100vw, 540px) - 24px);
  height: 48px;
  border-radius: 24px;
  background: var(--primary);
  color: #fff;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 16px 0 8px;
  z-index: 40;
  box-shadow: 0 6px 18px rgba(76, 111, 255, 0.4);
  cursor: pointer;
}
.bar.slide-up-enter-from,
.bar.slide-up-leave-to {
  transform: translate(-50%, 150%);
}
.badge {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #f5a623;
  color: #fff;
  font-size: 12px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.bar-title {
  font-weight: 700;
  font-size: 15px;
}
.bar-sub {
  font-size: 12px;
  opacity: 0.85;
}
.bar-arrow {
  margin-left: auto;
}
.mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  z-index: 50;
}
.sheet {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  margin: 0 auto;
  max-width: 540px;
  max-height: 88vh;
  background: var(--bg);
  border-radius: 14px 14px 0 0;
  z-index: 51;
  display: flex;
  flex-direction: column;
  padding-bottom: var(--safe-bottom);
}
.close {
  position: absolute;
  right: 12px;
  top: -40px;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.9);
  color: #333;
  display: flex;
  align-items: center;
  justify-content: center;
}
.sh-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 14px 10px;
  background: var(--card);
  border-radius: 14px 14px 0 0;
}
.sh-head b {
  font-size: 16px;
}
.bal {
  margin-left: auto;
  font-size: 12px;
  color: var(--text-3);
}
.modes {
  display: flex;
  gap: 8px;
  padding: 8px 12px 0;
}
.modes button {
  flex: 1;
  height: 32px;
  border-radius: 8px;
  background: var(--card);
  color: var(--text-2);
  font-weight: 600;
}
.modes button.on {
  background: var(--primary);
  color: #fff;
}
.modes button:disabled {
  opacity: 0.5;
}
.modes small {
  font-weight: 400;
  font-size: 11px;
}
.list {
  overflow-y: auto;
  padding: 8px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
  min-height: 0;
}
.item {
  background: var(--card);
  border-radius: 10px;
  padding: 12px;
  border: 1px solid transparent;
}
.item.focus {
  border-color: var(--primary-weak);
}
.closed {
  font-size: 12px;
  color: var(--text-3);
  background: var(--cell);
  border-radius: 4px;
  padding: 1px 6px;
}
.odds.up {
  color: #19b26b;
}
.odds.down {
  color: #f04848;
}
.row1 {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 16px;
}
.odds {
  font-weight: 700;
  font-size: 18px;
  color: var(--text);
}
.mkt {
  margin: 4px 0;
  font-size: 15px;
}
.fmt {
  color: var(--text-2);
}
.live {
  margin-left: 6px;
  font-size: 11px;
  color: #fff;
  background: #e53935;
  border-radius: 4px;
  padding: 1px 4px;
  vertical-align: 2px;
}
.sub {
  color: var(--text-3);
  font-size: 13px;
  line-height: 1.6;
}
.row-between {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.trash {
  color: var(--text-3);
}
.input {
  margin-top: 8px;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 0 10px;
}
.input.active {
  border-color: var(--primary);
}
.input-row {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}
.input-row .input {
  flex: 1;
  min-width: 0;
  margin-top: 0;
}
.rsv {
  order: 4;
  margin-left: auto;
  flex-shrink: 0;
  font-size: 12px;
  color: var(--primary);
}
.input .win + .rsv {
  margin-left: 6px;
}
.stepper {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--text-2);
}
.stepper button {
  width: 28px;
  height: 40px;
  font-size: 20px;
  color: var(--text);
}
.stepper b {
  min-width: 40px;
  text-align: center;
  font-size: 15px;
}
.stepper button:first-of-type {
  border-left: 1px solid var(--line);
}
.rsv-tip {
  margin-top: 6px;
  font-size: 12px;
  color: var(--primary);
}
.cur {
  color: var(--text-2);
  font-size: 13px;
}
.val {
  font-size: 16px;
  font-weight: 600;
}
.val.ph {
  color: var(--text-3);
  font-weight: 400;
  font-size: 13px;
  order: 2;
}
.caret {
  width: 1.5px;
  height: 18px;
  background: var(--primary);
  animation: blink 1s steps(1) infinite;
}
@keyframes blink {
  50% {
    opacity: 0;
  }
}
.win {
  margin-left: auto;
  order: 3;
  font-size: 12px;
  color: var(--win);
}
.error {
  margin: 0 12px 6px;
  padding: 8px 10px;
  background: #fdecec;
  color: #d32f2f;
  border-radius: 8px;
  font-size: 13px;
}
.pad {
  background: var(--card);
  padding: 8px;
  border-top: 1px solid var(--line);
}
.quick {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 6px;
  margin-bottom: 6px;
}
.quick button {
  height: 36px;
  border-radius: 6px;
  background: var(--primary-weak);
  color: var(--primary);
  font-weight: 600;
  font-size: 15px;
  min-width: 0;
  padding: 0;
}
.keys {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  grid-auto-rows: 40px;
  gap: 6px;
}
.keys button {
  background: var(--cell);
  border-radius: 6px;
  font-size: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.keys button:active {
  background: var(--line);
}
.keys .fn {
  font-size: 15px;
  font-weight: 600;
}
.keys .tall {
  grid-row: span 2;
}
.actions {
  display: flex;
  gap: 10px;
  padding: 10px 12px;
  background: var(--card);
}
.ghost {
  width: 96px;
  height: 46px;
  border-radius: 8px;
  border: 1px solid var(--primary);
  color: var(--primary);
}
.primary {
  flex: 1;
  height: 46px;
  border-radius: 8px;
  background: var(--primary);
  color: #fff;
  font-size: 16px;
  font-weight: 600;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  line-height: 1.2;
}
.primary small {
  font-size: 11px;
  font-weight: 400;
  opacity: 0.85;
}
.primary:disabled {
  opacity: 0.5;
}
</style>
