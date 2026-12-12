<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAppStore } from '../stores/app'
import { matchText, t } from '../i18n'
import MatchCard from '../components/MatchCard.vue'
import Icon from '../components/Icon.vue'

const store = useAppStore()
const router = useRouter()
const query = ref('')
const offset = ref(0)
const limit = ref(20)
watch(query, () => { limit.value = 20 })
const matches = computed(() => store.matches.filter(m => !m.outright && m.status !== 'finished'))
const popular = computed(() => {
  const counts = new Map()
  for (const m of matches.value) if (m.hot) counts.set(m.league, (counts.get(m.league) || 0) + 1)
  const names = [...counts.keys()].sort((a,b) => counts.get(b) - counts.get(a))
  return names.slice(0, 3).map((_, i) => names[(offset.value + i) % names.length])
})
const results = computed(() => matches.value.filter(m => matchText(query.value, m.home, m.away, m.league)))
</script>
<template>
  <div class="search-page">
    <div class="hero">
      <header class="blue-head">
        <button @click="router.back()" :aria-label="$t('Back')"><Icon name="back" /></button>
        <b>{{ $t('Match search') }}</b>
        <button @click="router.push('/records')" :aria-label="$t('My Bets')"><Icon name="records" /></button>
      </header>
      <label><Icon name="search" :size="17" /><input type="search" autofocus v-model="query" :placeholder="$t('Search team / league')" /></label>
    </div>
    <section v-if="!query.trim()" class="card">
      <div class="title"><b>{{ $t('Trending searches') }}</b>
        <button @click="offset += 3"><Icon name="refresh" :size="14" /> {{ $t('Refresh picks') }}</button>
      </div>
      <button v-for="(name, i) in popular" :key="name" class="rank" @click="query = t(name)">
        <strong>{{ i + 1 }}</strong>{{ $t(name) }}<Icon name="right" :size="14" />
      </button>
    </section>
    <template v-else>
      <p v-if="!results.length">{{ $t('No matches') }}</p>
      <section v-for="m in results.slice(0,limit)" :key="m.id" class="card">
        <b class="title">{{ $t(m.league) }}</b>
        <MatchCard :match="m" />
      </section>
      <button v-if="results.length > limit" class="load-more" @click="limit += 20">{{ $t('Show more') }}</button>
    </template>
  </div>
</template>
<style scoped>
.search-page { padding-bottom: 90px; }
.hero { position: sticky; top: 0; z-index: 6; padding-bottom: 14px; color: white; background: linear-gradient(120deg,var(--hero),var(--hero-2)); border-radius: 0 0 16px 16px; }
.blue-head { background: transparent; }
label, .rank, .title, .title button { display: flex; align-items: center; gap: 8px; }
label { margin: 0 14px; border: 1px solid #ffffff88; border-radius: 20px; padding: 9px 14px; }
input { flex: 1; min-width: 0; border: 0; outline: none; background: none; }
input::placeholder { color: #ffffffb0; }
section, p { margin: 10px 8px; }
.title, .rank { padding: 12px; justify-content: space-between; }
.title button { color: var(--primary); font-size: 13px; }
.rank { width: 100%; border-top: 1px solid var(--line); text-align: left; }
.rank strong { color: #ed614d; }
.rank .icon { margin-left: auto; }
</style>
