<script setup>
import TeamLogo from './TeamLogo.vue'
import Icon from './Icon.vue'

defineProps({ name:String, logo:String, count:Number, collapsed:Boolean })
defineEmits(['toggle'])
</script>

<template>
  <section class="league card">
    <button class="lg-head" :aria-expanded="!collapsed" @click="$emit('toggle')">
      <TeamLogo :name="name" :src="logo" :size="18" />
      <span class="ellipsis">{{ $t(name) }}</span>
      <small v-if="collapsed" class="lg-count">{{ count }}</small>
      <Icon :name="collapsed ? 'down' : 'up'" :size="16" class="lg-arrow" />
    </button>
    <slot v-if="!collapsed" />
  </section>
</template>

<style scoped>
.league {
  margin-bottom: 8px;
  overflow: hidden;
}
.lg-head {
  width: 100%;
  text-align: left;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 12px;
  font-size: 15px;
  cursor: pointer;
}
.lg-count {
  background: var(--cell);
  border-radius: 4px;
  padding: 0 5px;
  font-size: 12px;
  color: var(--text-2);
}
.lg-arrow {
  margin-left: auto;
  color: var(--text-3);
}
</style>
