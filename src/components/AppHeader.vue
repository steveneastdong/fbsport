<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAppStore } from '../stores/app'
import Icon from './Icon.vue'
import BalanceChip from './BalanceChip.vue'
import SideDrawer from './SideDrawer.vue'

defineProps({ dark: Boolean })
const store = useAppStore()
const route = useRoute()
const router = useRouter()

const SECTIONS = [
  { name: 'home', label: 'Sports' },
  { name: 'virtual', label: 'Virtual' },
  { name: 'esports', label: 'Esports' },
]
const current = computed(() => SECTIONS.find((s) => s.name === route.name) || SECTIONS[0])
const menu = ref(false)
const drawer = ref(false)

function go(s) {
  menu.value = false
  if (s.name !== route.name) router.push({ name: s.name })
}
</script>

<template>
  <header class="top" :class="{ dark }">
    <button class="icon-btn" :aria-label="$t('Menu')" :aria-expanded="drawer" @click="drawer = true"><Icon name="menu" :size="24" /></button>
    <div class="switch">
      <button class="title" @click="menu = !menu">
        {{ $t(current.label) }} <Icon :name="menu ? 'double-up' : 'double-down'" :size="14" />
      </button>
      <transition name="fade">
        <div v-if="menu" class="menu">
          <button v-for="s in SECTIONS" :key="s.name" :class="{ on: s.name === current.name }" @click="go(s)">{{ $t(s.label) }}</button>
        </div>
      </transition>
    </div>
    <BalanceChip v-model:hidden="store.hideBalance" :balance="store.balance" @refresh="store.refreshBalance()" />
    <button class="icon-btn rec" :aria-label="$t('My Bets')" @click="router.push('/records')">
      <Icon name="records" :size="22" />
      <i v-if="store.pendingCount" class="dot">{{ store.pendingCount > 99 ? '99+' : store.pendingCount }}</i>
    </button>
  </header>
  <div v-if="menu" class="menu-mask" @click="menu = false" />
  <SideDrawer :esports="route.name === 'esports'" :open="drawer" @close="drawer = false" />
</template>

<style scoped>
.top {
  position: sticky;
  top: 0;
  z-index: 25;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 50px;
  padding: 0 10px;
  background: var(--card);
  color: var(--text);
}
.icon-btn {
  display: inline-flex;
  position: relative;
}
.switch {
  position: relative;
  margin-right: auto;
}
.title {
  font-size: 17px;
  font-weight: 700;
  display: flex;
  align-items: center;
  gap: 2px;
}
.menu {
  position: absolute;
  top: 34px;
  left: -4px;
  z-index: 30;
  background: #1c1f2b;
  border-radius: 8px;
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 120px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
}
.menu button {
  height: 38px;
  border-radius: 6px;
  color: #fff;
  font-size: 15px;
}
.menu button.on {
  background: var(--primary);
}
.menu-mask {
  position: fixed;
  inset: 0;
  z-index: 24;
}
.dot {
  position: absolute;
  top: -6px;
  right: -8px;
  background: #e53935;
  color: #fff;
  font-style: normal;
  font-size: 10px;
  border-radius: 8px;
  padding: 0 4px;
  line-height: 15px;
  min-width: 15px;
  text-align: center;
}
</style>
