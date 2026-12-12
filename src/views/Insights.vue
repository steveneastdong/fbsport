<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { homeHistory } from '../mock/engine'
import { useAppStore } from '../stores/app'
import { formatTime, formatOdds } from '../utils/odds'
import TeamLogo from '../components/TeamLogo.vue'
import Icon from '../components/Icon.vue'

const store = useAppStore()
const router = useRouter()
const sample = ref(10)
const minute = computed(() => Math.floor(store.now / 60000))
const list = computed(() => {
  const cutoff = minute.value * 60000
  const seen = new Set()
  return store.matches.filter(m => {
    if (m.sportId !== 1 || m.outright || !['today','early'].includes(m.status) || seen.has(m.league)) return false
    seen.add(m.league)
    return true
  }).map(m => {
    const history = homeHistory(m.id, cutoff, sample.value)
    return { m, history, line: m.markets.find(mk => mk.id === 'ou')?.lines[0] }
  })
})
const over = row => row.history.filter(r => r.score[0] + r.score[1] > row.line.sels[0].line).length
</script>
<template>
  <div class="insight-page">
    <header class="blue-head">
      <button @click="router.back()" :aria-label="$t('Back')"><Icon name="back" /></button>
      <b>{{ $t('AI insights') }}</b><Icon name="fire" />
    </header>
    <p>{{ $t('Simulated home results · historical stats only, no AI predictions') }}</p>
    <div class="day-strip">
      <button v-for="n in [5,10,15]" :key="n" :class="{ on: sample === n }" @click="sample = n">{{ $t('Last {n} matches',{ n }) }}</button>
    </div>
    <p v-if="!list.length">{{ $t('No matches') }}</p>
    <section class="card" v-for="row in list" :key="row.m.id">
      <small>{{ $t(row.m.league) }} · {{ formatTime(row.m.startTime) }}</small>
      <button class="teams" @click="router.push('/match/'+row.m.id)">
        <TeamLogo :name="row.m.home" :size="32" /><b>{{ $t(row.m.home) }}</b><small>VS</small>
        <b>{{ $t(row.m.away) }}</b><TeamLogo :name="row.m.away" :size="32" />
      </button>
      <template v-if="row.history.length && row.line">
        <div class="metric">
          <strong>{{ over(row) }} / {{ row.history.length }}</strong>
          {{ $t('Home fixtures above {line} total goals', {line: row.line.sels[0].line}) }}
        </div>
        <div class="series no-scrollbar num">
          <span v-for="r in row.history" :key="r.id" :class="{ above: r.score[0]+r.score[1] > row.line.sels[0].line }" :title="formatTime(r.time)">{{ r.score.join('-') }}</span>
        </div>
        <button class="market" @click="router.push('/match/'+row.m.id+'?tab=hcpou')">
          {{ $t('Over/Under') }} {{ row.line.sels[0].line }}
          <b>{{ row.line.sels.map(s => formatOdds(s.odds,store.settings.oddsFormat)).join(' / ') }}</b><Icon name="right" :size="16" />
        </button>
      </template>
      <p v-else>{{ $t('No results') }}</p>
    </section>
  </div>
</template>
<style scoped>
.insight-page { min-height: 100vh; padding-bottom: 80px; background: linear-gradient(var(--hero) 0, var(--hero-2) 210px, var(--bg) 500px); }
header { padding-right: 15px; background: transparent; }
.insight-page > p { color: #e5eaff; text-align: center; font-size: 12px; margin: 2px 10px 12px; }
.day-strip { background: none; }
.day-strip button.on { background: #547aff; }
section { margin: 10px; padding: 14px; text-align: center; }
small { font-size: 12px; color: var(--text-2); }
.teams, .market, .series { width: 100%; display: flex; align-items: center; gap: 8px; }
.teams { margin: 15px 0; }
.teams b { flex: 1; }
.metric { font-size: 13px; text-align: left; }
strong { font-size: 19px; margin-right: 6px; color: var(--primary); }
.series { padding: 10px 0; overflow: auto; gap: 4px; }
.series span { font-size: 12px; padding: 5px; background: var(--cell); border-radius: 5px; flex: 1 0 auto; }
.series .above { color: var(--primary); background: var(--primary-weak); }
.market { padding: 10px; border-radius: 7px; background: var(--cell); font-size: 13px; }
.market b { margin-left: auto; }
</style>
