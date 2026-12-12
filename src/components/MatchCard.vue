<script setup>
import { computed, inject, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { hcpLabel, ouLabel } from '../utils/lines.js'
import { formatClock, formatTime } from '../utils/odds'
import { t } from '../i18n'
import ScoreGrid from './ScoreGrid.vue'
import Icon from './Icon.vue'
import TeamLogo from './TeamLogo.vue'
import OddsButton from './OddsButton.vue'

const props = defineProps({ match: Object, actions: Array })
const ui = inject('matchUi')
const router = useRouter()

const mk = (id) => props.match.markets.find((m) => m.id === id)
const hcp = computed(() => mk('hcpset') || mk('hcp')) // 网球主盘为让盘
// 第一页左列：有让球类盘口用让球，否则用是 / 否型盘口（如格斗的「是否打满全场」）
const side = computed(() => hcp.value || props.match.markets.find((m) => m.id === 'dist'))
// 只有单一盘口（预测类）时只显示一页
const win = computed(() => mk('1x2') || mk('ml'))
const ou = computed(() => mk('ou'))
const hasPage0 = computed(() => !!(side.value || ou.value || !win.value))
const yesNo = computed(() => win.value?.name === 'Outcome') // 预测类：是 / 否
const SEL_LABEL = { yes: 'Yes', no: 'No', odd: 'Odd', even: 'Even' }
const sideLabel = (sel) => sel?.display || (sel?.line != null ? hcpLabel(sel.line) : t(SEL_LABEL[sel?.name] || ''))
const totalLabel = (sel, over) => sel?.display || (sel?.line == null ? '' : t(over ? 'O {line}' : 'U {line}', {line:ouLabel(sel.line)}))
const oe = computed(() => mk('oe'))
// 有平局的项目（足球、五人制足球、手球、冰球）：独赢为三项
const isFoot = computed(() => win.value?.lines[0].sels.length === 3)
const fav = computed(() => ui.isFavorite(props.match.id))

const hasWin = computed(() => !!win.value)
const canSwipe = computed(() => hasPage0.value && hasWin.value)
const page = ref(ui.listMarket === '1x2' && canSwipe.value ? 1 : 0)
const scroller = ref(null)
function onScroll(e) {
  const el = e.target
  page.value = Math.round(el.scrollLeft / el.clientWidth)
}
function goPage(i) {
  scroller.value?.scrollTo({ left: i * scroller.value.clientWidth, behavior: 'smooth' })
}
// 切换亚洲版 / 国际版时已渲染的卡片跟着翻页
watch(
  () => ui.listMarket,
  (v) => canSwipe.value && goPage(v === '1x2' ? 1 : 0),
)
watch(canSwipe, enabled => {
  page.value = enabled && ui.listMarket === '1x2' ? 1 : 0
  if (scroller.value) scroller.value.scrollLeft = page.value * scroller.value.clientWidth
}, { flush:'post' })
// 首次渲染根据偏好定位到对应页
function setRef(el) {
  if (el && !scroller.value) {
    scroller.value = el
    if (page.value) requestAnimationFrame(() => (el.scrollLeft = el.clientWidth))
  }
}

const expanded = ref('')
const extraLines = computed(() => Array.from({ length:Math.max(1,side.value?.lines.length || 0,ou.value?.lines.length || 0)-1 },
  (_,i) => ({side:side.value?.lines[i+1]?.sels, total:ou.value?.lines[i+1]?.sels})))
const scoreMarket = computed(() => mk('cs'))
const mapHandicap = computed(() => mk('hcpmap'))
const showPeriods = computed(() => props.match.periods?.length && (!props.match.events || props.match.periods[0].label.startsWith('Period ')))
const totals = computed(() => [0,1].map(i => props.match.periods.reduce((n, p) => n + p.score[i], 0)))
const toggleExtra = key => { expanded.value = expanded.value === key ? '' : key }
const statusText = computed(() => {
  const m = props.match
  if (m.statusLabel) return m.statusLabel
  if (m.status === 'live') return `${t(m.period)} ${m.clockLabel ? t(m.clockLabel) : m.clock != null ? formatClock(m.clock) : ''}`.trim()
  if (m.status === 'finished') return t('FT')
  return formatTime(m.startTime)
})

const hasCat = computed(() => props.match.markets.some((m) => m.cat))
function openDetail(tab) {
  router.push({ path: '/match/' + props.match.id, query: typeof tab === 'string' ? { tab } : {} })
}
</script>

<template>
  <div class="mc" @click="openDetail">
    <div class="head">
      <button class="bell" :aria-pressed="fav" :aria-label="$t('Favorites')" :class="{ on: fav }" @click.stop="ui.toggleFavorite(match.id)"><Icon name="star" :size="16" /></button>
      <span class="status" :class="{ live: match.status === 'live' }">{{ statusText }}</span>
      <span class="count"><template v-if="match.marketCount != null">{{ match.marketCount }}+</template><Icon name="right" :size="12" /></span>
      <div class="col-heads">
        <template v-if="page === 0 && hasPage0"><span>{{ $t(side?.name || 'Handicap') }}</span><span>{{ $t('O/U') }}</span></template>
        <template v-else><span>{{ $t(win?.name || '1X2') }}</span><span>{{ mapHandicap ? $t(mapHandicap.name) : isFoot ? $t('Draw') : oe ? $t('Odd/Even') : '' }}</span></template>
      </div>
    </div>

    <div class="body">
      <button class="teams" @click.stop="openDetail">
        <span class="team">
          <TeamLogo :src="match.homeLogo" :name="match.home" />
          <span class="name ellipsis">{{ $t(match.home) }}</span>
          <span v-if="match.score" class="score num">{{ match.score[0] }}</span>
        </span>
        <span class="team">
          <TeamLogo :src="match.awayLogo" :name="match.away" />
          <span class="name ellipsis">{{ $t(match.away) }}</span>
          <span v-if="match.score" class="score num">{{ match.score[1] }}</span>
        </span>
      </button>

      <div class="pages no-scrollbar" :ref="setRef" @scroll.passive="onScroll" @click.stop>
        <div v-if="hasPage0" class="page">
          <div class="grid">
            <OddsButton :match-id="match.id" :sel="side?.lines[0].sels[0]" :label="sideLabel(side?.lines[0].sels[0])" :locked="match.locked" />
            <OddsButton :match-id="match.id" :sel="ou?.lines[0].sels[0]" :label="totalLabel(ou?.lines[0].sels[0], true)" :locked="match.locked" />
            <OddsButton :match-id="match.id" :sel="side?.lines[0].sels[1]" :label="sideLabel(side?.lines[0].sels[1])" :locked="match.locked" />
            <OddsButton :match-id="match.id" :sel="ou?.lines[0].sels[1]" :label="totalLabel(ou?.lines[0].sels[1], false)" :locked="match.locked" />
          </div>
        </div>
        <div v-if="hasWin" class="page">
          <div class="grid" :class="{ span: isFoot, single: !isFoot && !oe && !mapHandicap }">
            <OddsButton :match-id="match.id" :sel="win?.lines[0].sels[0]" :label="$t(yesNo ? 'Yes' : 'Home')" :locked="match.locked" />
            <OddsButton v-if="isFoot" class="draw" :match-id="match.id" :sel="win?.lines[0].sels[1]" :label="$t('Draw')" :locked="match.locked" />
            <OddsButton v-else-if="mapHandicap" :match-id="match.id" :sel="mapHandicap.lines[0].sels[0]" :label="sideLabel(mapHandicap.lines[0].sels[0])" :locked="match.locked" />
            <OddsButton v-else-if="oe" :match-id="match.id" :sel="oe?.lines[0].sels[0]" :label="$t('Odd')" :locked="match.locked" />
            <OddsButton :match-id="match.id" :sel="win?.lines[0].sels[isFoot ? 2 : 1]" :label="$t(yesNo ? 'No' : 'Away')" :locked="match.locked" />
            <OddsButton v-if="mapHandicap" :match-id="match.id" :sel="mapHandicap.lines[0].sels[1]" :label="sideLabel(mapHandicap.lines[0].sels[1])" :locked="match.locked" />
            <OddsButton v-if="!isFoot && oe" :match-id="match.id" :sel="oe?.lines[0].sels[1]" :label="$t('Even')" :locked="match.locked" />
          </div>
        </div>
      </div>
    </div>
    <div v-if="canSwipe" class="dots" @click.stop>
      <button v-for="i in 2" :key="i" :aria-label="$t(i === 1 ? 'Handicap/OU' : '1X2')" :aria-pressed="page === i - 1" :class="{ on: page === i - 1 }" @click="goPage(i - 1)" />
    </div>

    <div v-if="match.format || showPeriods" class="periods no-scrollbar num">
      <b v-if="match.format">{{ match.format }}</b>
      <template v-if="showPeriods">
        <span v-for="p in match.periods" :key="p.label">{{ $t(p.label) }} <b>{{ p.score.join('-') }}</b></span>
        <span v-if="[3,6,7,8,9].includes(match.sportId)">Σ {{ totals.join('-') }} ({{ totals[0] + totals[1] }})</span>
      </template>
    </div>
    <div class="foot" v-if="match.corners || match.events?.length || match.cards || match.yellows || match.reds || match.halfScore || match.video || match.animation">
      <Icon v-if="match.video" name="tv" :size="15" :aria-label="$t('Live video')" />
      <Icon v-if="match.animation" name="pitch" :size="15" :aria-label="$t('Animation')" />
      <span v-if="match.halfScore">{{ $t('HT {h}-{a}', { h: match.halfScore[0], a: match.halfScore[1] }) }}</span>
      <span v-if="match.corners" class="stat"><Icon name="corner" :size="14" />{{ match.corners.join('-') }}</span>
      <span v-if="match.yellows || (match.cards && match.reds)" class="stat"><i class="yellow" />{{ (match.yellows || match.cards.map((n,i) => n - match.reds[i])).join('-') }}</span>
      <span v-else-if="match.cards">{{ $t('Bookings') }} {{ match.cards.join('-') }}</span>
      <span v-if="match.reds" class="stat"><i class="red" />{{ match.reds.join('-') }}</span>
      <span v-if="match.events?.length">{{ $t('Goals {list}', { list: match.events.map(e => e.min + '′').join(' ') }) }}</span>
    </div>
    <div class="foot actions no-scrollbar" @click.stop v-if="hasCat || scoreMarket || extraLines.length || actions?.length">
      <button v-if="extraLines.length" class="pill" @click.stop="toggleExtra('lines')" :aria-expanded="expanded === 'lines'">{{ $t('More lines') }} <Icon :name="expanded === 'lines' ? 'up' : 'down'" :size="12" /></button>
      <button v-if="scoreMarket" class="pill" @click.stop="toggleExtra('score')" :aria-expanded="expanded === 'score'">{{ $t('Correct Score') }} <Icon :name="expanded === 'score' ? 'up' : 'down'" :size="12" /></button>
      <button v-for="cat in ['corners','cards'].filter(c => match.markets.some(m => m.cat === c))" :key="cat" class="pill" @click.stop="openDetail(cat)">{{ $t(cat === 'corners' ? 'Corners' : 'Bookings') }}</button>
      <button v-for="action in actions" :key="action.id" class="pill" @click.stop="toggleExtra(action.id)" :aria-expanded="expanded === action.id">
        {{ $t(action.label) }} <Icon :name="expanded === action.id ? 'up' : 'down'" :size="12" />
      </button>
    </div>
    <ScoreGrid v-if="expanded === 'score' && scoreMarket" :match="match" :market="scoreMarket" />
    <div v-if="expanded === 'lines' && extraLines.length" class="more" @click.stop>
      <div v-for="(ln,i) in extraLines" :key="i" class="more-row">
        <OddsButton v-for="k in [0,1]" :key="'side'+k" :match-id="match.id" :sel="ln.side?.[k]" :label="sideLabel(ln.side?.[k])" layout="row" :locked="match.locked" />
        <OddsButton v-for="k in [0,1]" :key="'total'+k" :match-id="match.id" :sel="ln.total?.[k]" :label="totalLabel(ln.total?.[k],k===0)" layout="row" :locked="match.locked" />
      </div>
    </div>
    <div v-if="actions?.some(a => a.id === expanded)" @click.stop>
      <slot name="extra" :action="expanded" />
    </div>
  </div>
</template>

<style scoped>
.mc {
  --odds-width: 48%;
  padding: 8px 9px;
  border-top: 1px solid var(--line);
  cursor: pointer;
}
.head {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-2);
  min-height: 22px;
}
.bell {
  color: var(--text-3);
  display: inline-flex;
}
.bell.on {
  color: #f5a623;
}
.bell.on :deep(path) {
  fill: #f5a623;
}
.status {
  min-width: 0;
  text-wrap: balance;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
.status.live {
  color: var(--text-2);
  font-weight: 500;
}
.count {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  color: var(--text-3);
  margin-right: auto;
}
.col-heads span { overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
.col-heads {
  width: var(--odds-width);
  flex-shrink: 0;
  display: grid;
  grid-template-columns: repeat(2,minmax(0,1fr));
  text-align: center;
  color: var(--text-3);
}
.body {
  display: flex;
  gap: 8px;
  margin-top: 6px;
}
.teams {
  text-align: left;
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-around;
  gap: 3px;
}
.team {
  width: 100%;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  height: 39px;
}
.name {
  flex: 1;
  font-size: 15px;
  font-weight: 600;
  white-space: normal;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-height: 1.16;
}
.score {
  font-size: 16px;
  font-weight: 700;
  color: var(--text);
}
.pages {
  width: var(--odds-width);
  flex-shrink: 0;
  display: flex;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
}
.page {
  min-width: 0;
  flex: 0 0 100%;
  scroll-snap-align: start;
}
.grid {
  display: grid;
  grid-template-columns: repeat(2,minmax(0,1fr));
  gap: 3px;
}
.grid :deep(.odds) {
  min-height: 39px;
  padding: 2px;
}
.grid :deep(.val) { font-size: 14px; }
@media (max-width: 360px) {
  .grid :deep(.label), .head { font-size: 11px; }
  .head { gap: 3px; }
  .team { gap: 4px; }
  .name { font-size: 14px; }
}
/* 没有单双盘时，胜 / 负与两队上下对齐 */
.grid.single {
  grid-template-columns: 1fr;
}
.grid.span .draw {
  grid-row: span 2;
  grid-column: 2;
  height: 100%;
}
.dots {
  display: flex;
  width: var(--odds-width);
  margin-left: auto;
  justify-content: center;
  margin-bottom: -5px;
}
.dots button {
  display: grid;
  place-items: center;
  width: 18px;
  height: 15px;
}
.dots button::after {
  content: '';
  width: 12px;
  height: 3px;
  border-radius: 2px;
  background: var(--line);
}
.dots button.on::after { background: var(--primary); }
.more {
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.more-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}
.more-row :deep(.label) {
  font-size: 11px;
}
.more-row :deep(.val) {
  font-size: 13px;
}
.more-row :deep(.odds.row) {
  flex-direction: column;
  justify-content: center;
  gap: 0;
  min-height: 42px;
  padding: 2px 4px;
}
.periods { display: flex; white-space: nowrap; overflow-x: auto; gap: 10px; margin-top: 7px; font-size: 11px; color: var(--text-2); }
.periods b { color: var(--text); }
.stat i { width: 8px; height: 12px; border-radius: 1px; background: #f6c02d; }
.stat .red { background: #e94754; }
.pill[aria-expanded=true] { color: var(--primary); border-color: currentColor; }
.foot {
  flex-wrap: wrap;
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--text-2);
}
.stat {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}
.actions {
  flex-wrap: nowrap;
  overflow-x: auto;
  gap: 6px;
}
.actions .pill { flex: none; }
.pill {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 12px;
  color: var(--text-2);
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 3px 8px;
}
</style>
