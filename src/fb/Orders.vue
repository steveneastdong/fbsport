<script setup>
import { ref, watch, inject } from 'vue'
import { useRouter } from 'vue-router'
import { useFeed } from './useFeed.js'
import { languages } from './events.js'
import { preferences } from './preferences.js'
import { currencyName } from './content.js'
import Icon from '../components/Icon.vue'

const router = useRouter()
const merchant = inject('merchant')
const settled = ref(false)
const days = ref(7)
const page = ref(1)
const labels = ['Created','Confirming','Rejected','Cancelled','Accepted','Settled']
const {data,loading,error,refresh} = useFeed(() => merchant.value.h5 && {
  kind:'orders', lang:languages[preferences.lang], page:page.value, settled:settled.value, days:days.value,
})
watch([settled,days],()=>{ page.value = 1 },{flush:'sync'})
watch([page,settled,days],()=>window.scrollTo(0,0))
</script>
<template>
  <div class="orders">
    <div class="pinned">
      <header class="blue-head">
        <button :aria-label="$t('Back')" @click="router.options.history.state.back ? router.back() : router.replace('/bet')"><Icon name="back"/></button>
        <b>{{ $t('My Bets') }}</b>
        <button :disabled="loading" :aria-label="$t('Refresh')" @click="refresh"><Icon name="refresh"/></button>
      </header>
      <div class="day-strip">
        <button v-for="item in [false,true]" :key="String(item)" :class="{on:settled===item}" @click="settled=item">
          {{ $t(item ? 'Settled' : 'Unsettled') }}
          <span v-if="item===settled && data">{{ data.approximate ? '≈' : '' }}{{ data.total }}</span>
        </button>
      </div>
      <div class="day-strip" v-if="settled">
        <button v-for="n in [1,7,30]" :key="n" :class="{on:days===n}" @click="days=n">{{ $t(n===1 ? 'Last 24 hours' : 'Last {n} days',{n}) }}</button>
      </div>
    </div>
    <p v-if="!merchant.h5">{{ $t('Unavailable') }}</p>
    <p v-else-if="loading">{{ $t('Loading') }}…</p>
    <p v-else-if="error">{{ $t(error) }}</p>
    <p v-else-if="!data?.orders.length">{{ $t('No orders') }}</p>
    <article v-else v-for="order in data.orders" :key="order.id" class="card">
      <div class="pair"><small>#{{ order.id }}</small><b>{{ $t(labels[order.status] || 'Other') }}</b></div>
      <small>{{ $t('Placed') }} · {{ new Date(order.created).toLocaleString() }}</small>
      <div v-for="(s,i) in order.selections" :key="i" class="selection">
        <small>{{ s.league }}</small>
        <b>{{ s.title }}</b>
        <div>{{ s.market }} · {{ s.selection }} <span v-if="s.odds">@ {{ s.odds }}</span></div>
      </div>
      <div class="pair">{{ $t('Stake') }} <b>{{ currencyName(order.currencyId) }} {{ order.stake ?? '—' }}</b></div>
      <div v-if="settled && order.net !== null" class="pair">{{ $t('Net result') }} <b>{{ order.net }}</b></div>
      <small v-if="order.settled">{{ $t('Settled') }} · {{ new Date(order.settled).toLocaleString() }}</small>
      <div v-if="order.reason">{{ order.reason }}</div>
    </article>
    <footer v-if="page>1 || data?.more" class="pair">
      <button :disabled="loading || page===1" @click="page--">{{ $t('Previous') }}</button>
      {{ page }}
      <button :disabled="loading || !data?.more" @click="page++">{{ $t('Next') }}</button>
    </footer>
  </div>
</template>
<style scoped>
.pinned { position:sticky; top:0; }
.orders { padding-bottom:calc(18px + var(--safe-bottom)); }
article { padding:14px; margin:9px; line-height:1.65; overflow-wrap:anywhere; }
.pair { display:flex; justify-content:space-between; gap:8px; align-items:center; }
.selection { display:grid; margin:8px 0; border-block:1px solid var(--line); padding-block:7px; }
small, p { color:var(--text-2); }
p { margin-top:55px; text-align:center; }
footer { padding:12px; }
footer button { color:var(--primary); padding:10px; }
button:disabled { opacity:.45; }
</style>
