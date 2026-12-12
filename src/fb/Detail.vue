<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { languages } from './events.js'
import { preferences } from './preferences.js'
import { useEvents } from './useEvents.js'
import EventCard from './EventCard.vue'
import FeedStatus from './FeedStatus.vue'
import Icon from '../components/Icon.vue'

const route = useRoute()
const router = useRouter()
const query = computed(() => ({ kind: 'detail', id: route.params.id, lang: languages[preferences.lang] }))
const { rows, loading, error, code, updated, reload } = useEvents(query)
const event = computed(() => rows.value.find(row => String(row.id) === route.params.id))
</script>
<template>
  <header class="blue-head">
    <button :aria-label="$t('Back')" @click="router.options.history.state.back ? router.back() : router.replace('/bet')"><Icon name="back" /></button>
    <b>{{ $t('FB Sports · Read only') }}</b>
    <button @click="router.replace('/bet')" :aria-label="$t('Sports')"><Icon name="all" /></button>
  </header>
  <FeedStatus :loading="loading" :updated="updated" :error="error" :code="code" @refresh="reload()" />
  <EventCard v-if="event" :event="event" detail />
  <p v-else-if="!loading && !error">{{ $t('Match not found or finished') }}</p>
</template>
<style scoped>
header { position: sticky; top: 0; z-index: 1; }
p { text-align: center; margin: 50px 12px; }
</style>
