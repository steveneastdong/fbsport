<script setup>
import { computed } from 'vue'
import { t } from '../i18n'
import { hcpLabel, ouLabel, selectionLabel } from '../utils/lines.js'
import Icon from './Icon.vue'
import TeamLogo from './TeamLogo.vue'
import ScoreGrid from './ScoreGrid.vue'
import OddsButton from './OddsButton.vue'

const props = defineProps({ match:Object, market:Object, pinnable:Boolean, pinned:Boolean })
const collapsed = defineModel('collapsed', { type:Boolean, default:false })
defineEmits(['pin'])
const columns = computed(() => ({ gridTemplateColumns: `repeat(${props.market.cols}, minmax(0, 1fr))` }))

const heads = computed(() => {
  const m = props.match
  const mk = props.market
  if (mk.headings) return mk.headings
  if (mk.id === 'outright') return []
  const names = mk.lines[0].sels.map((s) => s.name).join(',')
  if (names === 'home,draw,away') return [m.home, 'Draw', m.away]
  if (names === 'home,none,away') return [m.home, 'No Goal', m.away]
  if (names === 'home,away') return [m.home, m.away]
  if (names === 'over,under') return ['Over', 'Under']
  if (names === 'odd,even') return ['Odd', 'Even']
  if (names === 'yes,no') return ['Yes', 'No']
  return []
})

const SEL_TEXT = {
  '1X': 'Home or Draw',
  12: 'Home or Away',
  X2: 'Draw or Away',
  ...Object.fromEntries(['home', 'draw', 'away'].flatMap((a) => ['home', 'draw', 'away'].map((b) => [`${a}/${b}`, `${a[0].toUpperCase() + a.slice(1)}/${b[0].toUpperCase() + b.slice(1)}`]))),
}
function label(s) {
  if (s.display != null) return s.display
  const mk = props.market
  if (mk.id === 'threeWay') return hcpLabel(s.name === 'away' ? -s.line : s.line)
  if (mk.id === 'winBoth') return t(selectionLabel(props.match, mk, null, s))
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
  <section class="card mk">
    <div class="mk-head">
      <button class="title" :aria-expanded="!collapsed" @click="collapsed = !collapsed">{{ $t(market.name) }}</button>
      <button v-if="pinnable" class="pin" :aria-pressed="pinned" :aria-label="$t('Pin market') + ' ' + $t(market.name)"
        :class="{ on:pinned }" @click="$emit('pin')"><Icon name="top" :size="18" /></button>
    </div>
    <ScoreGrid v-if="!collapsed && market.group === 'cs'" :match="match" :market="market" />
    <template v-else-if="!collapsed">
      <div v-if="heads.length" class="cols" :style="columns">
        <span v-for="(h,i) in heads" :key="i">
          <TeamLogo v-if="h === match.home || h === match.away" :src="h === match.home ? match.homeLogo : match.awayLogo" :name="h" :size="16" />
          <span class="ellipsis">{{ $t(h) }}</span>
        </span>
      </div>
      <div v-for="(ln,i) in market.lines" :key="ln.id ?? i" class="grid" :class="{ compact:market.compact }" :style="columns">
        <small v-if="ln.caption">{{ ln.caption }}</small>
        <OddsButton v-for="s in ln.sels" :key="s.id" :match-id="match.id" :sel="s"
          :label="label(s)" layout="row" :locked="match.locked" />
      </div>
    </template>
  </section>
</template>

<style scoped>
.mk {
  margin-bottom: 8px;
  padding: 0 8px 8px;
}
.mk-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 44px;
  font-size: 16px;
  border-left: 3px solid var(--primary);
  padding-left: 8px;
  margin-left: -8px;
}
.title {
  flex: 1;
  text-align: left;
  min-height: 44px;
  padding: 6px 0;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.pin {
  padding: 8px;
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
.cols > span {
  min-width: 0;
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
.grid small { grid-column: 1/-1; text-align: center; color: var(--text-2); }
.grid :deep(.label) { white-space: normal; overflow-wrap: anywhere; }
.grid :deep(.val) { flex: none; }
.compact :deep(.odds.row) { flex-direction: column; justify-content: center; gap: 2px; padding: 5px; }
@media (max-width: 360px) {
  .grid :deep(.odds.row) { padding-inline: 5px; gap: 3px; }
  .grid :deep(.val) { font-size: 14px; }
}
</style>
