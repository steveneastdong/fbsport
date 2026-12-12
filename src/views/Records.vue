<script setup>
import { t } from '../i18n'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAppStore, sysLabel } from '../stores/app'
import { recordMatches } from '../utils/calendar'
import { formatDateTime, formatMoney, formatOdds, ODDS_FORMATS } from '../utils/odds'
import Icon from '../components/Icon.vue'

const store = useAppStore()
const router = useRouter()
const tab = ref('pending')
const spin = ref(false)

const period = ref(1)
const active = ref(true)
const periods = [[1,'Today'],[-1,'Yesterday'],[7,'7 days'],[30,'Last 30 days']]
const list = computed(() => store.records.filter(r => recordMatches(r, tab.value, period.value, active.value, store.now)))
const fmt = (r, odds) => formatOdds(odds, r.oddsFormat || 'eu')
const oddsName = r => ODDS_FORMATS.find(f => f.value === r.oddsFormat)?.label || 'Decimal'
const RESERVE_STATE = {
  reserved: { text: 'Pending', cls: 'wait' },
  reserve_cancelled: { text: 'Cancelled', cls: 'gray' },
  reserve_expired: { text: 'Expired', cls: 'gray' },
  reserve_failed: { text: 'Failed', cls: 'gray' },
}
function curOdds(r) {
  const l = r.legs[0]
  return store.currentSel(l.matchId, l.selId)?.odds
}
function leftText(r) {
  const s = Math.max(0, Math.ceil((r.expireAt - store.now) / 1000))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}
const total = computed(() => list.value.reduce((a, b) => a + b.stake, 0))
const pnl = computed(() => list.value.reduce((a, b) => a + (b.payout ?? 0) - b.stake, 0))
const money = (n) => {
  const m = formatMoney(n)
  return `${m.int}.${m.dec}`
}
const RESULT = {
  win: { text: 'Won', cls: 'win' },
  half_win: { text: 'Half Won', cls: 'win' },
  lose: { text: 'Lost', cls: 'lose' },
  half_lose: { text: 'Half Lost', cls: 'lose' },
  partial: { text: 'Partial Return', cls: '' }, // 复式串关：部分组合中奖，返还少于本金
  draw: { text: 'Push', cls: '' },
  push: { text: 'Push', cls: '' },
  cashout: { text: 'Cashed Out', cls: 'co' },
  void: { text: 'Void', cls: '' },
}

// 提前结算：点击后进入确认态，确认时锁定当时看到的金额
const confirming = ref(null) // { id, value }
const busy = ref(null)
function startCashout(r) {
  if (busy.value) return
  const q = store.cashoutQuote(r)
  if (q?.ok) confirming.value = { id: r.id, value: q.value }
}
function confirmCashout(r) {
  if (busy.value) return
  const value = confirming.value.value
  busy.value = r.id
  setTimeout(() => {
    const res = store.cashout(r.id, value)
    busy.value = null
    if (res.changed) {
      confirming.value = { id: r.id, value: res.value }
      store.showToast(res.message, res.params)
      return
    }
    confirming.value = null
    store.showToast(res.message, res.params)
  }, 800)
}

function refresh() {
  store.refreshRecords()
  spin.value = true
  setTimeout(() => (spin.value = false), 600)
}
async function copy(id) {
  try {
    await navigator.clipboard.writeText(id)
    store.showToast('Bet ID copied')
  } catch {
    store.showToast(id)
  }
}
function sysTitle(r) {
  const l = sysLabel(r.sys, r.sys.n)
  return t(l.key, l.params) + (l.times ? ` ×${l.times}` : '')
}
// 冠军盘赛果形如 'Winner：A、B'，盘口名与队名分别翻译
const finalText = (f) => {
  const i = f.indexOf('：')
  return i < 0 ? t(f) : t(f.slice(0, i)) + '：' + t(f.slice(i + 1))
}
</script>

<template>
  <div class="rec">
    <header class="head">
      <button :class="{ on: tab === 'pending' }" @click="tab = 'pending'">
        {{ $t('Open') }} <Icon v-if="tab === 'pending'" name="refresh" :size="14" :class="{ spin }" @click.stop="refresh" />
      </button>
      <button :class="{ on: tab === 'settled' }" @click="tab = 'settled'">{{ $t('Settled') }}</button>
      <button :class="{ on: tab === 'reserve' }" @click="tab = 'reserve'">{{ $t('Reserve Bets') }}</button>
      <button class="x" @click="router.back()"><Icon name="close" :size="22" /></button>
    </header>

    <div v-if="tab === 'settled'" class="day-strip no-scrollbar">
      <button v-for="[id,name] in periods" :key="id" :class="{on: period === id}" @click="period = id">{{ $t(name) }}</button>
    </div>
    <div v-if="tab === 'reserve'" class="day-strip">
      <button :class="{on: active}" @click="active = true">{{ $t('Active') }}</button>
      <button :class="{on: !active}" @click="active = false">{{ $t('Inactive') }}</button>
    </div>
    <div class="summary card">
      <div><small>{{ $t('Total:') }}</small><b>{{ list.length }}</b></div>
      <div><small>{{ $t('Total stake:') }}</small><b class="num">¥ {{ money(total) }}</b></div>
      <div v-if="tab === 'settled'">
        <small>{{ $t('P/L:') }}</small><b class="num" :class="pnl >= 0 ? 'win' : 'lose'">{{ pnl >= 0 ? '+' : '' }}{{ money(pnl) }}</b>
      </div>
    </div>

    <div v-for="r in list" :key="r.id" class="item card">
      <div class="title">
        <b v-if="r.type === 'single'">{{ $t(r.legs[0].selection) }} <span class="num">@{{ fmt(r,r.odds) }}</span></b>
        <b v-else-if="r.sys">{{ sysTitle(r) }} <small class="per">{{ $t('¥{amount} per bet', { amount: money(r.unit) }) }}</small></b>
        <b v-else>{{ $t('{n}-Fold', { n: r.legs.length }) }} <span class="num">@{{ fmt(r,r.odds) }}</span></b>
        <span v-if="RESERVE_STATE[r.status]" class="state" :class="RESERVE_STATE[r.status].cls">{{ $t(RESERVE_STATE[r.status].text) }}</span>
        <span v-else-if="r.status !== 'settled'" class="state ok">{{ $t('Confirmed') }}<small v-if="r.reserved" class="rtag">{{ $t('Reserved fill') }}</small></span>
        <span v-else class="state" :class="RESULT[r.result]?.cls">{{ $t(RESULT[r.result]?.text) }}</span>
      </div>
      <div v-for="(l, i) in r.legs" :key="i" class="leg" :class="{ multi: r.legs.length > 1 }">
        <template v-if="r.legs.length > 1">
          <div class="leg-sel">{{ $t(l.selection) }} <span class="num">@{{ fmt(r,l.odds) }}</span><span v-if="l.result" class="leg-res" :class="RESULT[l.result]?.cls">{{ $t(RESULT[l.result]?.text) }}</span></div>
        </template>
        <div class="mkt">{{ $t(l.market) }} · {{ $t(oddsName(r)) }}</div>
        <div class="sub">{{ $t('Kick-off {time}', { time: formatDateTime(l.startTime).slice(0, 16) }) }}</div>
        <div class="match">{{ $t(l.matchName) }}<span v-if="l.final" class="final num">{{ $t('Result {score}', { score: finalText(l.final) }) }}</span></div>
        <div class="sub">{{ $t(l.league) }}</div>
      </div>
      <div class="money">
        <div>
          <small>{{ $t('Stake') }}</small>
          <b class="num">¥ {{ money(r.stake) }}</b>
        </div>
        <div class="r">
          <small>{{ r.status === 'settled' ? $t('Payout') : r.status.startsWith('reserve') ? $t('Reserve To Win') : $t('To Win') }}</small>
          <b class="num red">¥ {{ money(r.status === 'settled' ? r.payout : r.potential - r.stake) }}</b>
        </div>
      </div>
      <div v-if="r.status === 'reserved'" class="rsv-box">
        <div class="rsv-info">
          <span>{{ $t('Target odds') }} <b class="num">@{{ fmt(r,r.odds) }}</b></span>
          <span>{{ $t('Current') }} <b class="num">@{{ fmt(r,curOdds(r)) }}</b></span>
          <span>{{ $t('Time left') }} <b class="num">{{ leftText(r) }}</b></span>
        </div>
        <div v-if="r.unheld" class="rsv-note">{{ $t('Stake will be deducted when filled') }}</div>
        <button class="co-cancel wide" @click="store.cancelReservation(r.id)">{{ $t('Cancel reserve') }}</button>
      </div>
      <template v-if="r.status === 'confirmed' && store.cashoutQuote(r)">
        <div v-if="!store.cashoutQuote(r).ok" class="co-row">
          <button class="co-btn off" disabled>{{ $t(store.cashoutQuote(r).reason?.message ?? store.cashoutQuote(r).reason, store.cashoutQuote(r).reason?.params) }}</button>
        </div>
        <div v-else-if="confirming?.id === r.id" class="co-row">
          <button class="co-cancel" :disabled="busy === r.id" @click="confirming = null">{{ $t('Cancel') }}</button>
          <button class="co-btn confirm" :disabled="busy === r.id" @click="confirmCashout(r)">
            {{ busy === r.id ? $t('Settling…') : $t('Confirm Cash Out ¥{amount}', { amount: confirming.value.toFixed(2) }) }}
          </button>
        </div>
        <div v-else class="co-row">
          <button class="co-btn" @click="startCashout(r)">
            {{ $t('Cash Out') }} <b class="num">¥{{ store.cashoutQuote(r).value.toFixed(2) }}</b>
          </button>
        </div>
      </template>
      <div class="foot">
        <span class="num">{{ r.id }} <button @click="copy(r.id)"><Icon name="copy" :size="13" /></button></span>
        <span class="num">{{ tab === 'settled' && r.settledAt ? $t('Settled') + ' ' + formatDateTime(r.settledAt) : formatDateTime(r.createdAt) }}</span>
      </div>
    </div>

    <div v-if="!list.length" class="empty">{{ $t('No bets yet') }}</div>
  </div>
</template>

<style scoped>
.rec {
  padding: 0 8px 30px;
}
.head {
  position: sticky;
  top: 0;
  z-index: 5;
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 10px 0;
  background: var(--bg);
}
.rsv-box {
  padding-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.rsv-note {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 4px;
}
.rsv-info {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-2);
}
.rsv-info b {
  color: var(--text);
  font-size: 14px;
}
.co-cancel.wide {
  width: 100%;
}
.state.wait {
  color: #ff8a00;
}
.state.gray {
  color: var(--text-3);
}
.rtag {
  margin-left: 4px;
  font-size: 10px;
  color: #fff;
  background: #ff8a00;
  border-radius: 3px;
  padding: 0 3px;
}
.head button {
  flex: 1;
  white-space: nowrap;
  height: 36px;
  border-radius: 18px;
  background: var(--card);
  font-size: 15px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
}
.head button.on {
  background: var(--primary);
  color: #fff;
}
.head .x {
  flex: 0 0 36px;
  background: none;
}
.spin {
  animation: spin 0.6s linear;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.summary {
  display: flex;
  gap: 18px;
  padding: 10px 12px;
  margin-bottom: 8px;
  font-size: 13px;
}
.summary div {
  display: flex;
  flex-direction: column;
}
.summary small {
  color: var(--text-3);
}
.item {
  padding: 12px;
  margin-bottom: 8px;
  border-left: 4px solid var(--primary);
}
.title {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 16px;
}
.state {
  flex-shrink: 0;
  font-size: 14px;
}
.state.ok {
  color: var(--ok);
}
.win {
  color: var(--win);
}
.lose {
  color: var(--down);
}
.per {
  font-weight: 400;
  font-size: 12px;
  color: var(--text-3);
  margin-left: 4px;
}
.final {
  margin-left: 8px;
  font-size: 12px;
  color: var(--primary);
  font-weight: 600;
}
.leg-res {
  margin-left: 8px;
  font-size: 12px;
}
.leg {
  padding: 6px 0;
  border-bottom: 1px solid var(--line);
}
.leg.multi .leg-sel {
  font-weight: 600;
}
.mkt {
  font-size: 14px;
  margin: 2px 0;
}
.match {
  font-size: 15px;
  margin-top: 6px;
}
.sub {
  font-size: 12px;
  color: var(--text-3);
}
.money {
  display: flex;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
}
.money div {
  flex: 1;
  display: flex;
  flex-direction: column;
}
.money .r {
  align-items: flex-end;
  border-left: 1px solid var(--line);
}
.money small {
  font-size: 13px;
}
.red {
  color: var(--win);
}
.co-row {
  display: flex;
  gap: 8px;
  padding-top: 10px;
}
.co-btn {
  flex: 1;
  height: 40px;
  border-radius: 8px;
  background: linear-gradient(90deg, #ff9f1a, #ff6a00);
  color: #fff;
  font-size: 15px;
  font-weight: 600;
}
.co-btn b {
  margin-left: 4px;
}
.co-btn.confirm {
  background: var(--primary);
}
.co-btn.off {
  background: var(--cell);
  color: var(--text-3);
  font-weight: 400;
}
.co-btn:disabled:not(.off) {
  opacity: 0.6;
}
.co-cancel {
  width: 80px;
  height: 40px;
  border-radius: 8px;
  border: 1px solid var(--line);
  color: var(--text-2);
}
.state.co {
  color: #ff8a00;
}
.foot {
  display: flex;
  justify-content: space-between;
  padding-top: 8px;
  font-size: 11px;
  color: var(--text-3);
}
.foot button {
  color: var(--text-3);
  vertical-align: -2px;
}
.empty {
  text-align: center;
  color: var(--text-3);
  padding: 80px 0;
}
</style>
