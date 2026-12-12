<script setup>
import { nextTick, ref } from 'vue'
import { useRouter } from 'vue-router'
import { MAX_STAKE, MIN_STAKE, useAppStore } from '../stores/app'
import { ODDS_FORMATS } from '../utils/odds'
import { LOCALES } from '../i18n'
import BalanceChip from './BalanceChip.vue'
import Icon from './Icon.vue'

const props = defineProps({ open: Boolean, esports: Boolean })
const emit = defineEmits(['close'])
const store = useAppStore()
const router = useRouter()

const groups = [
  { key: 'lang', title: 'Language', cols: 2, options: LOCALES, raw: true },
  { key: 'theme', title: 'Theme', cols: 1, options: [{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'Follow system' }] },
  { key: 'oddsFormat', title: 'Odds format', cols: 2, options: ODDS_FORMATS },
  { key: 'listMarket', title: 'Default market', cols: 2, options: [{ value: '1x2', label: '1X2' }, { value: 'hcp', label: 'Handicap/OU' }] },
  { key: 'acceptOdds', title: 'Odds changes', cols: 1, options: [{ value: 'better', label: 'Accept better odds' }, { value: 'any', label: 'Accept any odds' }, { value: 'none', label: 'Accept no changes' }] },
  { key: 'cashout', title: 'Cash-out changes', cols: 1, options: [{ value: 'accept', label: 'Accept value changes' }, { value: 'none', label: "Don't accept value changes" }] },
  { key: 'reserveDeduct', title: 'Reserve bet deduction', cols: 1, options: [{ value: 'accept', label: 'Accept reserve deduction' }, { value: 'none', label: "Don't accept reserve deduction" }], tip: true },
  { key: 'rise', title: 'Odds colors', cols: 2, options: [{ value: 'red', label: 'Red rise', down: 'Green fall' }, { value: 'green', label: 'Green rise', down: 'Red fall' }] },
  { key: 'sortBy', title: 'Sorting', cols: 2, options: [{ value: 'time', label: 'By time' }, { value: 'league', label: 'By league' }] },
]
const QUICK_AT = 8 // 快捷金额放在「涨跌颜色」之后、排序之前

// 快捷投注金额：点击金额直接编辑
const quickTab = ref('quickSingle')
const editing = ref(-1)
const draft = ref('')
const editInput = ref(null)
function editQuick(i) {
  editing.value = i
  draft.value = String(store.settings[quickTab.value][i])
  nextTick(() => editInput.value?.[0]?.select())
}
function saveQuick() {
  const i = editing.value
  if (i < 0) return
  editing.value = -1
  const v = Math.round(Number(draft.value))
  if (!(v >= MIN_STAKE && v <= MAX_STAKE)) return store.showToast('Stake limit {min}-{max}', { min: MIN_STAKE, max: MAX_STAKE.toLocaleString() })
  const list = [...store.settings[quickTab.value]]
  list[i] = v
  store.settings[quickTab.value] = list
  store.persist()
}

function set(key, value) {
  store.settings[key] = value
  store.persist()
}
function go(path) {
  emit('close')
  router.push(path)
}
function logout() {
  emit('close')
  store.logout()
  router.replace({ name: 'login' })
}
</script>

<template>
  <transition name="fade"><div v-if="open" class="mask" @click="emit('close')" /></transition>
  <transition name="slide-left">
    <aside v-if="open" class="drawer no-scrollbar" :class="{ esports }">
      <button class="close-menu" :aria-label="$t('Close')" @click="emit('close')"><Icon name="close" :size="18" /></button>
      <div class="user">
        <div class="hi"><Icon name="user" :size="18" /> {{ $t('Hi, {name}', { name: store.user?.username }) }}</div>
        <BalanceChip v-model:hidden="store.hideBalance" :balance="store.balance" @refresh="store.refreshBalance()" />
      </div>
      <section v-if="esports" class="portals">
        <button @click="emit('close')"><Icon name="esport" /> {{ $t('Esports') }}</button>
        <button @click="go('/')"><Icon name="football" /> {{ $t('Sports') }}</button>
      </section>
      <section class="links">
        <button @click="go('/results')"><Icon name="trophy" :size="16" /> {{ $t('Results') }}<Icon name="right" :size="14" class="r" /></button>
        <button @click="go('/records')"><Icon name="records" :size="16" /> {{ $t('My Bets') }}<Icon name="right" :size="14" class="r" /></button>
        <button @click="go('/notices')"><Icon name="speaker" :size="16" /> {{ $t('Announcements') }}<Icon name="right" :size="14" class="r" /></button>
        <button @click="go('/help?tab=rules')"><Icon name="book" :size="16" /> {{ $t('Sports Rules') }}<Icon name="right" :size="14" class="r" /></button>
        <button @click="go('/help?tab=guides')"><Icon name="help" :size="16" /> {{ $t('Betting Guide') }}<Icon name="right" :size="14" class="r" /></button>
        <button @click="go('/simulator')"><Icon name="play" :size="16" /> {{ $t('Have a try') }}<Icon name="right" :size="14" class="r" /></button>
      </section>
      <template v-for="(g, gi) in groups" :key="g.key">
        <section v-if="gi === QUICK_AT" class="quick">
          <h4>{{ $t('Quick bet amounts') }}<span class="cur">CNY</span></h4>
          <div class="qtabs">
            <button :class="{ on: quickTab === 'quickSingle' }" @click="quickTab = 'quickSingle'; editing = -1">{{ $t('Single') }}</button>
            <button :class="{ on: quickTab === 'quickParlay' }" @click="quickTab = 'quickParlay'; editing = -1">{{ $t('Parlay') }}</button>
          </div>
          <div class="qgrid">
            <template v-for="(q, i) in store.settings[quickTab]" :key="quickTab + i">
              <input v-if="editing === i" ref="editInput" v-model="draft" class="qcell num editing" inputmode="numeric" @blur="saveQuick" @keyup.enter="saveQuick" />
              <button v-else class="qcell num" @click="editQuick(i)">{{ q }}</button>
            </template>
          </div>
          <p class="hint">{{ $t('Tap an amount to edit') }}</p>
        </section>
        <section>
          <h4>{{ $t(g.title) }}</h4>
          <div class="opts" :style="{ gridTemplateColumns: `repeat(${g.cols}, 1fr)` }">
            <label v-for="o in g.options" :key="o.value" class="opt" @click="set(g.key, o.value)">
              <i class="radio" :class="{ on: store.settings[g.key] === o.value }" />
              <template v-if="o.down">
                <span class="rise" :class="o.value">▲ {{ $t(o.label) }}</span>
                <span class="fall" :class="o.value">▼ {{ $t(o.down) }}</span>
              </template>
              <template v-else>{{ g.raw ? o.label : $t(o.label) }}</template>
            </label>
          </div>
          <p v-if="g.tip" class="hint">{{ $t(store.settings.reserveDeduct === 'accept' ? 'Stake is deducted when the reserve bet is placed' : 'Stake is deducted only when the reserve bet is filled') }}</p>
        </section>
      </template>
      <section>
        <button class="logout" @click="logout"><Icon name="logout" :size="16" /> {{ $t('Log out') }}</button>
      </section>
    </aside>
  </transition>
</template>

<style scoped>
.esports .close-menu { position: absolute; right: 4px; top: 4px; display: grid; place-items: center; width: 40px; height: 40px; color: var(--text-2); }
.user { background: linear-gradient(130deg,#512f97,#141841); padding-block: 32px; }
.portals { display: flex; gap: 8px; padding-block: 14px; }
.portals button { flex: 1; background: linear-gradient(120deg,#7b5cff,#4544ac); border-radius: 9px; display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 66px; }
.portals button + button { background: linear-gradient(120deg,#226bd9,#403197); }
.esports .links button { padding-block: 15px; }
.links {
  padding-top: 4px;
  padding-bottom: 4px;
}
.links button {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 10px 0;
  font-size: 14px;
  color: var(--text);
}
.links button + button {
  border-top: 1px solid var(--line);
}
.links .r {
  margin-left: auto;
  color: var(--text-3);
}
.mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 60;
}
.drawer {
  position: fixed;
  top: 0;
  bottom: 0;
  left: max(0px, calc(50vw - 270px));
  width: min(80vw, 420px);
  background: var(--bg);
  z-index: 61;
  overflow-y: auto;
}
.close-menu { position: absolute; right: 4px; top: 4px; display: grid; place-items: center; width: 40px; height: 40px; color: var(--text-2); }
.user {
  background: var(--card);
  padding: 16px 14px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: flex-start;
}
.hi {
  font-weight: 700;
  display: flex;
  align-items: center;
  gap: 6px;
}
section {
  background: var(--card);
  margin-top: 8px;
  padding: 4px 14px 6px;
}
h4 {
  margin: 8px 0 4px;
  font-size: 15px;
  border-left: 3px solid var(--primary);
  padding-left: 8px;
}
.opts {
  display: grid;
}
.opt {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  font-size: 15px;
  cursor: pointer;
}
.radio {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 1.5px solid var(--text-3);
  position: relative;
}
.radio.on {
  border-color: var(--primary);
}
.radio.on::after {
  content: '';
  position: absolute;
  inset: 3px;
  border-radius: 50%;
  background: var(--primary);
}
.rise,
.fall {
  font-size: 14px;
}
.rise.red,
.fall.green {
  color: #e53935;
}
.rise.green,
.fall.red {
  color: #16a34a;
}
.fall {
  margin-left: 2px;
}
.hint {
  margin: 0 0 6px;
  font-size: 12px;
  color: var(--text-3);
}
h4 .cur {
  float: right;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-3);
}
.qtabs {
  display: flex;
  border-bottom: 1px solid var(--line);
  margin: 4px 0 10px;
}
.qtabs button {
  flex: 1;
  height: 34px;
  font-size: 14px;
  color: var(--text-2);
}
.qtabs button.on {
  color: var(--primary);
  font-weight: 600;
  box-shadow: inset 0 -2px 0 var(--primary);
}
.qgrid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-bottom: 6px;
}
.qcell {
  height: 38px;
  border-radius: 6px;
  border: 1px solid var(--line);
  background: var(--bg);
  font-size: 15px;
  font-weight: 600;
  color: var(--text);
  text-align: center;
  width: 100%;
  min-width: 0;
}
.qcell.editing {
  border-color: var(--primary);
  outline: none;
}
.logout {
  width: 100%;
  height: 42px;
  color: #e53935;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 15px;
}
</style>
