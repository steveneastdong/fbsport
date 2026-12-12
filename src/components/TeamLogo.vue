<script setup>
import { computed, ref } from 'vue'
const props = defineProps({ src: String, name: String, size: { type: Number, default: 22 } })

const PALETTE = ['#4c6fff', '#e53935', '#16a34a', '#f59e0b', '#8b5cf6', '#0ea5e9', '#ec4899', '#14b8a6', '#64748b', '#d97706']
const color = computed(() => {
  let h = 0
  for (const c of props.name || '') h = (h * 31 + c.charCodeAt(0)) >>> 0
  return PALETTE[h % PALETTE.length]
})
const failed = ref('')
const images = import.meta.glob('../assets/badges/*.{svg,png,webp}', { eager: true, import: 'default' })
const image = computed(() => {
  if (props.src) return props.src
  const slug = (props.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const key = '../assets/badges/' + slug
  return images[key + '.svg'] || images[key + '.webp'] || images[key + '.png']
})
const letter = computed(() => (props.name || '?').replace(/[()（）]/g, '').slice(0, 1))
</script>

<template>
  <img v-if="image && failed !== image" referrerpolicy="no-referrer" loading="lazy" :src="image" :width="size" :height="size" alt="" @error="failed = image" />
  <span v-else class="logo" :style="{ width: size + 'px', height: size + 'px', backgroundColor: color, fontSize: size * 0.48 + 'px' }">{{ letter }}</span>
</template>

<style scoped>
img { object-fit: contain; flex-shrink: 0; }
.logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  clip-path: polygon(50% 0,96% 12%,91% 61%,77% 83%,50% 100%,23% 83%,9% 61%,4% 12%);
  background-image: linear-gradient(115deg,transparent 35%,#ffffff27 35% 58%,transparent 58%);
  color: #fff;
  font-weight: 700;
  flex-shrink: 0;
  box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.35);
}
</style>
