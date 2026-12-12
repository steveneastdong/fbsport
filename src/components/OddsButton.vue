<script setup>
import { computed, inject, ref, watch } from 'vue'
import { formatOdds } from '../utils/odds'
import Icon from './Icon.vue'

const props = defineProps({
  matchId: [Number, String],
  sel: Object,
  label: String,
  locked: Boolean,
  layout: { type: String, default: 'stack' }, // stack: 上下排列（列表）, row: 左右排列（详情）
})
const ui = inject('matchUi')
const active = computed(() => props.sel && ui.selected?.(props.sel.id))
const isLocked = computed(() => props.locked || !props.sel || props.sel.closed || props.sel.odds == null)
const movement = ref('')
const trend = computed(() => ui.trend ? ui.trend(props.sel) : movement.value)
if (!ui.trend) {
  watch([() => props.sel?.id, () => props.sel?.name, () => props.sel?.odds], ([id,name,price], [oldId,oldName,oldPrice], cleanup) => {
    movement.value = ''
    if (!price || !oldPrice || id !== oldId || name !== oldName || price === oldPrice) return
    movement.value = price > oldPrice ? 'up' : 'down'
    const timer = setTimeout(() => { movement.value = '' },3000)
    cleanup(() => clearTimeout(timer))
  })
}

function onClick() {
  if (isLocked.value) return
  ui.select?.(props.matchId, props.sel.id)
}
</script>

<template>
  <button class="odds" :disabled="!ui.select || isLocked" :aria-label="isLocked ? [label, $t('Suspended')].filter(Boolean).join(' ') : undefined" :class="[layout, { active, locked: isLocked, bare: !label }]" @click.stop="onClick">
    <template v-if="isLocked"><span v-if="label && layout === 'row'" class="label">{{ $t(label) }}</span><Icon name="lock" :size="15" /></template>
    <template v-else>
      <span v-if="label" class="label ellipsis">{{ $t(label) }}</span>
      <span class="val num" :key="sel.odds" :class="trend">
        {{ formatOdds(sel.odds, ui.format) }}
        <i v-if="trend" class="arrow" :class="trend" />
      </span>
    </template>
  </button>
</template>

<style scoped>
.odds {
  background: var(--cell);
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 46px;
  padding: 4px 8px;
  transition: background 0.15s;
  width: 100%;
  min-width: 0;
}
.odds:disabled { cursor: default; opacity: 1; color: inherit; }
.odds.stack {
  flex-direction: column;
  gap: 1px;
}
.odds.row {
  justify-content: space-between;
  min-height: 38px;
  padding: 0 10px;
  gap: 6px;
}
.label {
  font-size: 12px;
  color: var(--text-2);
  max-width: 100%;
}
.val {
  font-size: 15px;
  font-weight: 700;
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 2px;
}
.val.up {
  animation: flash-up 3s;
}
.val.down {
  animation: flash-down 3s;
}
.arrow {
  width: 0;
  height: 0;
  border: 4px solid transparent;
}
.arrow.up {
  border-bottom-color: var(--odds-up);
  margin-top: -4px;
}
.arrow.down {
  border-top-color: var(--odds-down);
  margin-top: 4px;
}
.odds.row.bare {
  justify-content: center;
}
.odds.active {
  background: var(--primary);
}
.odds.active .label,
.odds.active .val {
  color: #fff;
}
.odds.locked {
  color: var(--text-3);
  cursor: not-allowed;
}
</style>
