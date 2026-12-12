<script setup>
import { computed, inject } from 'vue'
import { useRouter } from 'vue-router'
import { merchantClock } from './board.js'
import { formatClock } from '../utils/odds'
import { preferences, favorite } from './preferences.js'
import { toCard } from './card.js'
import MatchCard from '../components/MatchCard.vue'
import { t } from '../i18n'
import { marketTags } from './routes.js'
import MarketGroup from '../components/MarketGroup.vue'
import { detailMarket, tagLabel } from './detail.js'
import MarketPanel from './MarketPanel.vue'
import TeamLogo from '../components/TeamLogo.vue'
import Icon from '../components/Icon.vue'

const props = defineProps({ event: Object, grouped: Boolean })
const router = useRouter()
const m = computed(() => props.event)
const merchant = inject('merchant')
const start = computed(() => merchantClock(m.value.status === 'finished' ? null : merchant.value.timezone)(m.value.startTime))
const canOpen = computed(() => m.value.status !== 'finished')
const dictionary = inject('dictionary')
const preview = computed(() => {
  const group = m.value.markets[0]
  if (!group) return null
  const line = group.lines[0]
  return detailMarket(m.value,{...group, lines:[{...line,options:line.options.slice(0,3)}]},dictionary.value)
})
const card = computed(() => {
  const row = m.value
  const status = row.status === 'live'
    ? [dictionary.value?.periods[row.period] || t('In-Play'), row.clock == null ? '' : formatClock(row.clock)].join(' ').trim()
    : start.value.date + ' ' + start.value.time
  return toCard(row,status)
})
const actions = computed(() => {
  if (!merchant.value.h5) return []
  const tags = [...new Set(m.value.tags)].filter(tag => typeof tag === 'string' && Object.hasOwn(marketTags,tag))
  const ordered = tags.sort((a,b) => Number(b === 'cs') - Number(a === 'cs'))
  return [...ordered.map(id => ({ id, label:tagLabel(id,m.value.sid) })), { id:'tips', label:'Market tips' }]
})
</script>
<template>
  <MatchCard v-if="!m.outright && m.status !== 'finished'" :match="card" :actions="actions">
    <template #extra="{action}"><MarketPanel :event="m" :tag="action" /></template>
  </MatchCard>
  <article v-else class="event" :class="{card: !grouped, grouped}">
    <div class="meta">
      <button v-if="m.status !== 'finished'" :aria-label="$t('Favorites')" :aria-pressed="preferences.favorites.includes(m.id)" @click="favorite(m.id)">
        <Icon name="star" :size="17" />
      </button>
      <template v-if="!grouped">
        <TeamLogo :src="m.leagueLogo" :name="m.league" :size="16" />
        <b class="ellipsis">{{ m.league }}</b>
      </template>
      <Icon v-if="m.video" name="tv" :size="15" :aria-label="$t('Live video')" />
      <Icon v-if="m.animation" name="pitch" :size="15" :aria-label="$t('Animation')" />
      <span class="num">{{ start.date }} {{ start.time }} · {{ start.zone }}</span>
    </div>
    <button class="teams" :disabled="!canOpen" @click="router.push('/match/' + m.id)">
      <span class="names">
        <span><TeamLogo v-if="!m.outright" :name="m.home" :src="m.homeLogo" />{{ m.home }}</span>
        <span v-if="m.away"><TeamLogo :name="m.away" :src="m.awayLogo" />{{ m.away }}</span>
      </span>
      <span class="state" :class="{ live: m.status === 'live' }">
        <small v-if="m.status === 'live'">{{ dictionary?.periods[m.period] || $t('In-Play') }} {{ m.clock != null ? formatClock(m.clock) : '' }}</small>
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
    <MarketGroup v-if="preview" :match="m" :market="preview" />
  </article>
</template>
<style scoped>
.event { margin: 0 8px 10px; padding: 0 12px 10px; }
.meta, .teams, .names span, .stats { display: flex; align-items: center; gap: 8px; }
.meta { height: 40px; color: var(--text-2); font-size: 12px; border-bottom: 1px solid var(--line); }
.meta button { height: 38px; padding: 0 5px; display: grid; place-items: center; }
[aria-pressed=true] { color: #e9a200; }
.meta .num { margin-left: auto; white-space: nowrap; }
.grouped { margin: 0; border-top: 1px solid var(--line); }
.grouped .meta { height: 34px; border: 0; }
.grouped .meta .num { margin-left: 0; }
.grouped .teams { padding-top: 2px; }
.teams { width: 100%; text-align: left; padding: 10px 0 5px; }
.teams:disabled { cursor: default; }
.names { display: grid; gap: 10px; font-weight: 600; flex: 1; overflow-wrap: anywhere; }
.state { display: grid; text-align: center; gap: 4px; color: var(--text-2); }
.live { color: var(--up); }
strong { font-size: 19px; }
.stats { color: var(--text-2); padding: 6px 0; font-size: 12px; }
</style>
