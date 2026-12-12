<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HELP } from '../mock/help'
import { pick } from '../i18n'
import Icon from '../components/Icon.vue'
import HcpCalc from '../components/help/HcpCalc.vue'

const route = useRoute()
const router = useRouter()
const GUIDES = computed(() => pick(HELP).GUIDES)
const idx = computed(() => GUIDES.value.findIndex((g) => g.id === route.params.id))
const guide = computed(() => GUIDES.value[idx.value])
const next = computed(() => GUIDES.value[idx.value + 1])
</script>

<template>
  <div class="guide-page">
    <header class="top">
      <button @click="router.back()"><Icon name="back" :size="24" /></button>
      <b>{{ $t('Betting Guide') }}</b>
      <span class="sp" />
    </header>
    <template v-if="guide">
      <div class="hero">
        <span class="ic"><Icon :name="guide.icon" :size="26" /></span>
        <h2>{{ guide.title }}</h2>
        <p>{{ guide.sub }}</p>
      </div>
      <ol class="steps">
        <li v-for="(s, i) in guide.steps" :key="i" class="card">
          <span class="no num">{{ i + 1 }}</span>
          <div>
            <b>{{ s.t }}</b>
            <p>{{ s.d }}</p>
          </div>
        </li>
      </ol>
      <div v-if="guide.tool === 'hcp'" class="card tool">
        <b>{{ $t('Handicap calculator') }}</b>
        <HcpCalc />
      </div>
      <div class="actions">
        <button class="cta" @click="router.push(guide.link)">{{ guide.linkText || $t('Try it') }}</button>
        <button v-if="next" class="next" @click="router.replace({ name: 'guide', params: { id: next.id } })">{{ $t('Next: {title}', { title: next.title }) }} <Icon name="right" :size="12" /></button>
      </div>
    </template>
    <div v-else class="empty">{{ $t('Guide not found') }}</div>
  </div>
</template>

<style scoped>
.guide-page {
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
  margin: 12px;
  padding: 18px;
  border-radius: 16px;
  color: #fff;
  background: linear-gradient(120deg, var(--primary), #7b5cff);
}
.hero .ic {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  background: rgba(255, 255, 255, 0.2);
}
.hero h2 {
  margin: 10px 0 4px;
  font-size: 20px;
}
.hero p {
  margin: 0;
  font-size: 13px;
  opacity: 0.9;
}
.steps {
  list-style: none;
  margin: 0;
  padding: 0 12px;
  position: relative;
}
.steps li {
  display: flex;
  gap: 12px;
  padding: 12px;
  margin-bottom: 10px;
}
.no {
  flex: none;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--primary);
  color: #fff;
  font-size: 12px;
  font-weight: 700;
}
.steps b {
  font-size: 14px;
}
.steps p {
  margin: 4px 0 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-2);
}
.tool {
  margin: 0 12px 10px;
  padding: 12px;
}
.actions {
  padding: 6px 12px 40px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.cta {
  height: 46px;
  border-radius: 23px;
  background: var(--primary);
  color: #fff;
  font-size: 15px;
  font-weight: 600;
}
.next {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  color: var(--text-2);
  font-size: 13px;
}
.empty {
  padding: 80px 0;
  text-align: center;
  color: var(--text-3);
}
</style>
