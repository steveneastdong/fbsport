<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { PROMOS } from '../mock/notices'
import Icon from '../components/Icon.vue'

const route = useRoute()
const router = useRouter()
const promo = computed(() => PROMOS.find((p) => p.id === route.params.id))
</script>

<template>
  <div class="promo">
    <header class="top">
      <button @click="router.back()"><Icon name="back" :size="24" /></button>
      <b>{{ $t('Promotion') }}</b>
      <span class="sp" />
    </header>
    <template v-if="promo">
      <div class="hero" :style="{ background: promo.bg }">
        <span class="tag">{{ $tr(promo.tag) }}</span>
        <h2>{{ $tr(promo.title) }}</h2>
        <p>{{ $tr(promo.sub) }}</p>
        <Icon :name="promo.icon" :size="96" class="art" />
      </div>
      <section class="card sec">
        <h4>{{ $t('Period') }}</h4>
        <p>{{ $tr(promo.period) }}</p>
      </section>
      <section class="card sec">
        <h4>{{ $t('Details') }}</h4>
        <ol>
          <li v-for="(c, i) in $tr(promo.content)" :key="i">{{ c }}</li>
        </ol>
      </section>
      <div class="cta-wrap">
        <button class="cta" :style="{ background: promo.bg }" @click="router.push(promo.link)">{{ $tr(promo.cta) }}</button>
      </div>
    </template>
    <div v-else class="empty">{{ $t('Promotion not found or ended') }}</div>
  </div>
</template>

<style scoped>
.promo {
  min-height: 100vh;
  background: var(--bg);
}
.top {
  position: sticky;
  top: 0;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 48px;
  padding: 0 8px;
  background: var(--card);
  font-size: 16px;
}
.top .sp {
  width: 24px;
}
.hero {
  position: relative;
  overflow: hidden;
  margin: 12px;
  padding: 22px 18px;
  border-radius: 16px;
  color: #fff;
  min-height: 150px;
}
.hero h2 {
  margin: 10px 0 6px;
  font-size: 24px;
}
.hero p {
  margin: 0;
  font-size: 13px;
  opacity: 0.9;
}
.tag {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.22);
}
.art {
  position: absolute;
  right: -6px;
  bottom: -12px;
  opacity: 0.25;
}
.sec {
  margin: 0 12px 12px;
  padding: 14px;
}
.sec h4 {
  margin: 0 0 8px;
  font-size: 14px;
}
.sec p,
.sec ol {
  margin: 0;
  font-size: 13px;
  line-height: 1.8;
  color: var(--text-2);
}
.sec ol {
  padding-left: 18px;
}
.cta-wrap {
  padding: 8px 12px 40px;
}
.cta {
  width: 100%;
  height: 46px;
  border-radius: 23px;
  color: #fff;
  font-size: 15px;
  font-weight: 600;
}
.empty {
  padding: 80px 0;
  text-align: center;
  color: var(--text-3);
}
</style>
