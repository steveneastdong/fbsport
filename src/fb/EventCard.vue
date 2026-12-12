<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { kickoff } from './events.js'
import { formatClock, formatOdds } from '../utils/odds'
import { preferences, favorite } from './preferences.js'
import TeamLogo from '../components/TeamLogo.vue'
import Icon from '../components/Icon.vue'

const props = defineProps({ event: Object, detail: Boolean })
const router = useRouter()
const m = computed(() => props.event)
const canOpen = computed(() => !props.detail && m.value.status !== 'finished')
const groups = computed(() => props.detail ? m.value.markets : m.value.markets.slice(0, 1))
</script>
<template>
  <article class="card event">
    <div class="meta">
      <button v-if="m.status !== 'finished'" :aria-label="$t('Favorites')" :aria-pressed="preferences.favorites.includes(m.id)" @click="favorite(m.id)">
        <Icon name="star" :size="17" />
      </button>
      <TeamLogo :src="m.leagueLogo" :name="m.league" :size="16" />
      <b class="ellipsis">{{ m.league }}</b>
      <span class="num">{{ kickoff(m.startTime) }} · UTC−4</span>
    </div>
    <button class="teams" :disabled="!canOpen" @click="router.push('/match/' + m.id)">
      <span class="names">
        <span><TeamLogo v-if="!m.outright" :name="m.home" :src="m.homeLogo" />{{ m.home }}</span>
        <span v-if="m.away"><TeamLogo :name="m.away" :src="m.awayLogo" />{{ m.away }}</span>
      </span>
      <span class="state" :class="{ live: m.status === 'live' }">
        <small v-if="m.status === 'live'">{{ $t('In-Play') }} {{ m.clock != null ? formatClock(m.clock) : '' }}</small>
        <small v-if="m.status === 'finished'">{{ $t('FT') }}</small>
        <strong v-if="m.score" class="num">{{ m.score.join(' - ') }}</strong>
        <small v-else-if="m.status !== 'pre'">—</small>
        <small v-if="m.half">{{ $t('HT') }} {{ m.half.join('-') }}</small>
      </span>
      <Icon v-if="canOpen" name="right" :size="16" />
    </button>
    <div v-if="m.cards || m.corners" class="stats">
      <span v-if="m.corners">{{ $t('Corners') }} {{ m.corners.join('-') }}</span>
      <span v-if="m.cards">{{ $t('Bookings') }} {{ m.cards.join('-') }}</span>
    </div>
    <details v-for="group in groups" :key="group.id" open>
      <summary>{{ group.name }}</summary>
      <div class="line" v-for="line in (detail ? group.lines : group.lines.slice(0,1))" :key="line.id">
        <small v-if="line.label">{{ line.label }}</small>
        <div class="prices">
          <span v-for="(option,i) in (detail ? line.options : line.options.slice(0,3))" :key="i">
            {{ option.name }}
            <b class="num" v-if="option.odds">{{ formatOdds(option.odds,preferences.format) }}</b>
            <Icon v-else name="lock" :size="14" />
          </span>
        </div>
      </div>
    </details>
    <p v-if="detail && !groups.length">{{ $t('No markets available') }}</p>
  </article>
</template>
<style scoped>
.event { margin: 0 8px 10px; padding: 0 12px 10px; }
.meta, .teams, .names span, .stats, .line { display: flex; align-items: center; gap: 8px; }
.meta { height: 40px; color: var(--text-2); font-size: 12px; border-bottom: 1px solid var(--line); }
.meta button { height: 38px; padding: 0 5px; display: grid; place-items: center; }
[aria-pressed=true] { color: #e9a200; }
.meta .num { margin-left: auto; white-space: nowrap; }
.teams { width: 100%; text-align: left; padding: 10px 0 5px; }
.teams:disabled { cursor: default; }
.names { display: grid; gap: 10px; font-weight: 600; flex: 1; overflow-wrap: anywhere; }
.state { display: grid; text-align: center; gap: 4px; color: var(--text-2); }
.live { color: var(--up); }
strong { font-size: 19px; }
.stats, p { color: var(--text-2); padding: 6px 0; font-size: 12px; }
summary { padding: 10px 0; font-size: 13px; color: var(--text-2); cursor: pointer; }
.line + .line { margin-top: 5px; }
.prices { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(85px,100%),1fr)); flex: 1; gap: 5px; min-width: 0; }
.prices span { display: grid; place-items: center; align-content: center; gap: 3px; padding: 6px 2px; background: var(--cell); border-radius: 8px; color: var(--text-2); text-align: center; font-size: 12px; overflow-wrap: anywhere; }
.prices b { color: var(--text); font-size: 15px; }
</style>
