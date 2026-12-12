<script setup>
import { computed, ref } from 'vue'
import { formatMoney } from '../utils/odds'
import Icon from './Icon.vue'

const props = defineProps({
  balance: [Number, String],
  currency: { type: String, default: '¥' },
  loading: Boolean,
  error: Boolean,
  lazy: Boolean,
})
const hidden = defineModel('hidden', { type: Boolean, required: true })
defineEmits(['refresh'])
const spinning = ref(false)
const money = computed(() => {
  if (typeof props.balance === 'number') return formatMoney(props.balance)
  const [int,dec] = (props.balance ?? '—').split('.')
  return { int,dec }
})
</script>

<template>
  <div class="chip">
    <span v-if="currency" class="cur" :class="{ code: currency.length > 1 }">{{ currency }}</span>
    <span v-if="hidden" class="num amount">******</span>
    <span v-else-if="loading || error" role="status">{{ loading ? '…' : $t('Unavailable') }}</span>
    <span v-else class="num amount" role="status">{{ money.int }}<small v-if="money.dec">.{{ money.dec }}</small></span>
    <button :aria-label="$t(hidden ? 'Show balance' : 'Hide balance')" @click="hidden = !hidden">
      <Icon :name="hidden ? 'eye-off' : 'eye'" :size="16" />
    </button>
    <button v-if="!lazy || !hidden" :aria-label="$t('Refresh')" :disabled="loading"
      @click="spinning = true; $emit('refresh')" :class="{ spin: spinning }" @animationend="spinning = false">
      <Icon name="refresh" :size="16" />
    </button>
  </div>
</template>

<style scoped>
.chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px 3px 3px;
  border-radius: 20px;
  border: 1px solid var(--line);
  background: var(--card);
}
.cur {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #e53935;
  color: #ffd54f;
  font-size: 12px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.cur.code { width: auto; padding-inline: 5px; border-radius: 10px; }
.amount {
  overflow-wrap: anywhere;
  font-size: 15px;
  font-weight: 600;
}
.amount small {
  font-size: 11px;
}
button {
  display: inline-flex;
  color: var(--text-2);
}
.spin {
  animation: spin 0.6s linear;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
