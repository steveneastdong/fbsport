<script setup>
import Icon from '../components/Icon.vue'
defineProps({ loading: Boolean, error: String, code: [String,Number], updated: Number })
defineEmits(['refresh'])
</script>

<template>
  <div class="feed-status" :class="{ error }" role="status">
    <span v-if="error">{{ $t(error) }} {{ code }}</span>
    <span v-else-if="loading">{{ $t('Loading events') }}</span>
    <span v-else-if="updated">{{ $t('Updated') }} {{ new Date(updated).toLocaleTimeString() }}</span>
    <button :disabled="loading" @click="$emit('refresh')"><Icon name="refresh" :size="15" /> {{ $t('Refresh') }}</button>
  </div>
</template>
<style scoped>
.feed-status { display: flex; justify-content: space-between; align-items: center; padding: 3px 12px; color: var(--text-2); font-size: 12px; gap: 8px; }
.error { margin: 14px 8px; border-radius: 12px; padding: 14px; background: var(--card); font-size: 14px; line-height: 1.7; }
button { display: flex; white-space: nowrap; align-items: center; gap: 5px; color: var(--primary); min-height: 36px; }
button:disabled { opacity: .45; }
</style>
