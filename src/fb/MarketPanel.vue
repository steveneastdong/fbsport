<script setup>
import { computed, inject, ref, onActivated, onDeactivated } from 'vue'
import { languages, markets } from './events.js'
import { useFeed } from './useFeed.js'
import { preferences } from './preferences.js'
import { detailMarket } from './detail.js'
import MarketGroup from '../components/MarketGroup.vue'

const props = defineProps({event:Object,tag:String})
const active = ref(true)
onActivated(() => { active.value = true })
onDeactivated(() => { active.value = false })
const tips = computed(() => props.tag === 'tips')
const { data, loading, error, refresh } = useFeed(() => active.value && {
  kind:tips.value ? 'tips' : 'markets', id:props.event.id, lang:languages[preferences.lang],
  ...(!tips.value && {tag:props.tag}),
}, 30000)
const dictionary = inject('dictionary')
const groups = computed(() => markets({mg:data.value?.groups,ss:props.event.open ? 1 : 2})
  .map(group => detailMarket(props.event,group,dictionary.value)))
const reasons = computed(() => data.value?.tips?.filter(t => t.id === props.event.id) || [])
</script>
<template>
  <div class="panel">
    <p v-if="loading">{{ $t('Loading') }}…</p>
    <button v-else-if="error" @click="refresh">{{ $t(error) }} · {{ $t('Refresh') }}</button>
    <template v-else-if="tips">
      <p v-if="!reasons.length">{{ $t('No tips available') }}</p>
      <div v-for="(item,i) in reasons" :key="i" class="tip">
        <b>{{ item.name }} · {{ item.selection }}</b>
        <div>{{ item.reason }}</div>
      </div>
    </template>
    <template v-else-if="groups.length">
      <MarketGroup v-for="group in groups" :key="group.id" :match="event" :market="group" />
    </template>
    <p v-else>{{ $t('No markets available') }}</p>
  </div>
</template>
<style scoped>
.panel { font-size:13px; line-height:1.5; overflow-wrap:anywhere; }
.tip, p { background:var(--cell); margin:7px 0 0; padding:9px; border-radius:8px; color:var(--text-2); }
b { color:var(--text); }
button { color:var(--primary); padding:10px; }
</style>
