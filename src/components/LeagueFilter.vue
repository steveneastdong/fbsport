<script setup>
import { computed, ref, onMounted } from 'vue'
import Icon from './Icon.vue'

const props = defineProps({ groups: Array, selected: Set })
const emit = defineEmits(['apply', 'close'])
const dialog = ref()
onMounted(() => dialog.value.showModal())
const all = computed(() => props.groups.flatMap(g => g.leagues))
const draft = ref(new Set(props.selected ?? all.value.map(l => l.key)))
const chosen = computed(() => all.value.filter(l => draft.value.has(l.key)))
const folded = ref(new Set())
const selectedCount = rows => rows.filter(l => draft.value.has(l.key)).length
function toggle(rows) {
  const remove = selectedCount(rows) === rows.length
  for (const { key } of rows) remove ? draft.value.delete(key) : draft.value.add(key)
}
function apply() {
  emit('apply', chosen.value.length === all.value.length ? null : new Set(chosen.value.map(l => l.key)))
}
</script>
<template>
  <dialog ref="dialog" @cancel.prevent="emit('close')" :aria-label="$t('League filter')">
    <header class="blue-head">
      <button @click="emit('close')" :aria-label="$t('Close')"><Icon name="back" /></button>
      <b>{{ $t('League filter') }}</b>
      <button @click="folded = folded.size ? new Set() : new Set(groups.map(g => g.id))" :aria-label="$t('Toggle all')">
        <Icon :name="folded.size ? 'double-down' : 'double-up'" />
      </button>
    </header>
    <label class="all"><input type="checkbox" :checked="!!all.length && chosen.length === all.length"
      :indeterminate="!!chosen.length && chosen.length < all.length" @change="toggle(all)" />
      {{ $t('Select All') }} <small>{{ chosen.length }} / {{ all.length }}</small>
    </label>
    <main>
      <section v-for="g in groups" :key="g.id" class="card">
        <div class="group">
          <button @click="folded.has(g.id) ? folded.delete(g.id) : folded.add(g.id)">
            {{ $t(g.name) }} <Icon :name="folded.has(g.id) ? 'down' : 'up'" :size="16" />
          </button>
          <input type="checkbox" :aria-label="$t(g.name)" :checked="selectedCount(g.leagues) === g.leagues.length"
            :indeterminate="selectedCount(g.leagues)>0 && selectedCount(g.leagues)<g.leagues.length" @change="toggle(g.leagues)" />
        </div>
        <template v-if="!folded.has(g.id)">
          <label v-for="l in g.leagues" :key="l.key">
            <i :style="{ background: l.color }" /> <span class="ellipsis">{{ $t(l.name) }}</span>
            <small>{{ l.count }}</small><input type="checkbox" v-model="draft" :value="l.key" />
          </label>
        </template>
      </section>
      <p v-if="!all.length">{{ $t('No matches') }}</p>
    </main>
    <button class="apply" :disabled="!chosen.length && !!all.length" @click="apply">{{ $t('OK') }} ({{ chosen.length }})</button>
  </dialog>
</template>
<style scoped>
dialog[open] { position: fixed; inset: 0; display: flex; flex-direction: column; width: min(100%,540px); max-width: 100%; height: 100%; max-height: 100%; padding: 0; margin: auto; border: 0; color: var(--text); background: var(--bg); }
dialog::backdrop { background: #08133466; }
main { overflow-y: auto; overscroll-behavior: contain; flex: 1; padding: 0 8px; }
section { margin: 8px 0; }
label, .group, .group button { display: flex; align-items: center; gap: 8px; min-height: 43px; }
label, .group { padding: 0 12px; border-bottom: 1px solid var(--line); }
.group button { flex: 1; font-weight: bold; }
.all { background: var(--card); color: var(--primary); }
input { margin: 0; width: 18px; height: 18px; accent-color: var(--primary); flex: none; }
small { margin-left: auto; color: var(--text-2); background: var(--cell); padding: 3px 6px; border-radius: 5px; }
i { width: 8px; height: 8px; border-radius: 4px; }
.apply { padding: 13px; margin: 8px 12px calc(10px + var(--safe-bottom)); border-radius: 10px; background: var(--primary); color: white; font-weight: 600; }
.apply:disabled { opacity: .5; }
</style>
