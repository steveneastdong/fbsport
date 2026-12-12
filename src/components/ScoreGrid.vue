<script setup>
import { computed } from 'vue'
import OddsButton from './OddsButton.vue'

const props = defineProps({ match: Object, market: Object })
const columns = computed(() => {
  const groups = [[], [], []]
  for (const s of props.market.lines[0].sels) {
    if (!/^\d+-\d+$/.test(s.name)) continue
    const [h,a] = s.name.split('-').map(Number)
    groups[h > a ? 0 : h === a ? 1 : 2].push(s)
  }
  return groups.map(group => group.sort((x,y) => {
    const sum = item => item.name.split('-').reduce((n, v) => n + Number(v), 0)
    return sum(x) - sum(y)
  }))
})
const other = computed(() => props.market.lines[0].sels.filter(s => !/^\d+-\d+$/.test(s.name)))
</script>
<template>
  <div class="scores" @click.stop>
    <div v-for="(group,i) in columns" :key="i" class="column">
      <span class="ellipsis">{{ $t([match.home,'Draw',match.away][i]) }}</span>
      <OddsButton v-for="s in group" :key="s.id" :match-id="match.id" :sel="s" :label="s.name" :locked="match.locked" layout="row" />
    </div>
    <OddsButton class="other" v-for="s in other" :key="s.id" :match-id="match.id" :sel="s" :label="s.name" :locked="match.locked" />
  </div>
</template>
<style scoped>
.scores { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 4px; padding-top: 6px; }
.column { display: flex; flex-direction: column; gap: 4px; text-align: center; color: var(--text-2); font-size: 12px; }
.column span { padding-block: 5px; }
.other { grid-column: 1/-1; }
.scores :deep(.odds.row) { padding: 4px 7px; gap: 2px; }
.scores :deep(.val) { font-size: 13px; }
@media(max-width:385px) { .scores :deep(.odds.row) { flex-direction: column; justify-content: center; } }
</style>
