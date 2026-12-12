<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAppStore } from '../stores/app'
import { tr } from '../i18n'
import Icon from './Icon.vue'

const props = defineProps({ tone: { type: String, default: 'card' } }) // card | cell | dark
const store = useAppStore()
const router = useRouter()
const items = computed(() => store.notices.slice(0, 6))
// 滚动速度固定：按文字长度计算时长
const duration = computed(() => Math.max(14, items.value.reduce((a, n) => a + tr(n.title).length, 0) * 0.32))
</script>

<template>
  <div v-if="items.length" class="notice" :class="props.tone" @click="router.push({ name: 'notices' })">
    <Icon name="speaker" :size="17" class="spk" />
    <div class="viewport">
      <div class="track" :style="{ animationDuration: `${duration}s` }">
        <span v-for="k in 2" :key="k" class="run" :aria-hidden="k === 2">
          <span v-for="n in items" :key="n.id" class="item" :class="{ imp: n.important }">{{ $tr(n.title) }}</span>
        </span>
      </div>
    </div>
    <span class="more">
      <i v-if="store.unreadNotices.length" class="dot" />
      <Icon name="right" :size="14" />
    </span>
  </div>
</template>

<style scoped>
.notice {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 32px;
  margin: 8px 12px 0;
  padding: 0 8px 0 10px;
  border-radius: 16px;
  background: var(--card);
  color: var(--text-2);
  font-size: 12px;
  cursor: pointer;
}
.notice.cell {
  margin: 6px 0 8px;
  background: var(--cell);
}
.notice.dark {
  background: rgba(255, 255, 255, 0.06);
  color: rgba(255, 255, 255, 0.75);
}
.spk {
  flex: none;
  color: var(--primary);
}
.dark .spk {
  color: #b18cff;
}
.viewport {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  mask-image: linear-gradient(90deg, transparent, #000 12px, #000 calc(100% - 12px), transparent);
}
.track {
  display: inline-flex;
  white-space: nowrap;
  animation: marquee linear infinite;
}
.notice:hover .track {
  animation-play-state: paused;
}
.run {
  display: inline-flex;
}
.item {
  padding-right: 48px;
}
.item.imp {
  color: #f04848;
}
.more {
  flex: none;
  position: relative;
  display: flex;
  color: var(--text-3);
}
.dot {
  position: absolute;
  top: -3px;
  left: -5px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #f04848;
}
@keyframes marquee {
  from {
    transform: translateX(0);
  }
  to {
    transform: translateX(-50%);
  }
}
@media (prefers-reduced-motion: reduce) {
  .track {
    animation: none;
  }
}
</style>
