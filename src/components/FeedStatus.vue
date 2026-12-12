<script setup>
import Icon from './Icon.vue'
defineProps({ loading: Boolean, error: String, code: [String,Number], updated: Number, streaming:Boolean, notices:Object })
const descriptions = {added:'Added',removed:'Left list',scored:'Score changed',suspended:'Suspended',reopened:'Reopened'}
defineEmits(['refresh'])
</script>

<template>
  <div class="feed-status" :class="{ error }" role="status">
    <span v-if="error">{{ $t(error) }} {{ code }}</span>
    <span v-else-if="loading">{{ $t('Loading events') }}</span>
    <span v-else-if="updated">
      <b v-if="streaming">● {{ $t('Local push') }} · </b>{{ $t('Updated') }} {{ new Date(updated).toLocaleTimeString() }}
      <template v-for="(n,key) in notices" :key="key">
        <span class="change" v-if="n">{{ $t(descriptions[key]) }} {{ n }}</span>
      </template>
    </span>
    <button :disabled="loading" @click="$emit('refresh')"><Icon name="refresh" :size="15" /> {{ $t('Refresh') }}</button>
  </div>
</template>
<style scoped>
.feed-status { display: flex; justify-content: space-between; align-items: center; padding: 3px 12px; color: var(--text-2); font-size: 12px; gap: 8px; }
b { color:var(--ok); }
.change { display:inline-block; margin-left:6px; font-weight:600; color:var(--primary); }
.error { margin: 14px 8px; border-radius: 12px; padding: 14px; background: var(--card); font-size: 14px; line-height: 1.7; }
button { display: flex; white-space: nowrap; align-items: center; gap: 5px; color: var(--primary); min-height: 36px; }
button:disabled { opacity: .45; }
</style>
