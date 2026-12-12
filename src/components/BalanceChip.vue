<script setup>
import { computed, ref } from 'vue'
import { useAppStore } from '../stores/app'
import { formatMoney } from '../utils/odds'
import Icon from './Icon.vue'

defineProps({ dark: Boolean })
const store = useAppStore()
const money = computed(() => formatMoney(store.balance))
const spinning = ref(false)
function refresh() {
  spinning.value = true
  setTimeout(() => {
    spinning.value = false
    store.refreshBalance()
  }, 600)
}
</script>

<template>
  <div class="chip" :class="{ dark }">
    <span class="cur">¥</span>
    <span class="num amount" v-if="!store.hideBalance">{{ money.int }}<small>.{{ money.dec }}</small></span>
    <span class="num amount" v-else>******</span>
    <button @click="store.hideBalance = !store.hideBalance"><Icon :name="store.hideBalance ? 'eye-off' : 'eye'" :size="16" /></button>
    <button @click="refresh" :class="{ spin: spinning }"><Icon name="refresh" :size="16" /></button>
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
.amount {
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
