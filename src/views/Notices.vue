<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAppStore } from '../stores/app'
import { NOTICE_TYPES } from '../mock/notices'
import { formatDateTime } from '../utils/odds'
import Icon from '../components/Icon.vue'

const store = useAppStore()
const router = useRouter()
const type = ref('all')
const open = ref(null)
const list = computed(() => store.notices.filter((n) => type.value === 'all' || n.type === type.value))
const unread = (t) => store.unreadNotices.filter((n) => t === 'all' || n.type === t).length
const TYPE_TEXT = { system: 'System', match: 'Matches', promo: 'Promos' }

function toggle(n) {
  open.value = open.value === n.id ? null : n.id
  store.readNotice(n.id)
}
function readAll() {
  store.readNotice(...list.value.map((n) => n.id))
  store.showToast('All marked as read')
}
</script>

<template>
  <div class="notices">
    <header class="top">
      <button @click="router.back()"><Icon name="back" :size="24" /></button>
      <b>{{ $t('Announcements') }}</b>
      <button class="all" :disabled="!unread(type)" @click="readAll">{{ $t('Mark All Read') }}</button>
    </header>
    <nav class="types no-scrollbar">
      <button v-for="t in NOTICE_TYPES" :key="t.key" :class="{ on: type === t.key }" @click="type = t.key">
        {{ $t(t.label) }}<i v-if="unread(t.key)" class="badge num">{{ unread(t.key) }}</i>
      </button>
    </nav>
    <div v-if="!list.length" class="empty">{{ $t('No announcements') }}</div>
    <section v-for="n in list" :key="n.id" class="card item" :class="{ open: open === n.id }" @click="toggle(n)">
      <div class="row">
        <i v-if="!store.readNotices.includes(n.id)" class="dot" />
        <span class="tag" :class="n.type">{{ $t(TYPE_TEXT[n.type]) }}</span>
        <b class="ellipsis" :class="{ imp: n.important }">{{ $tr(n.title) }}</b>
        <Icon :name="open === n.id ? 'up' : 'down'" :size="14" class="arrow" />
      </div>
      <small class="time num">{{ formatDateTime(n.time).slice(0, 16) }}</small>
      <p v-if="open === n.id">{{ $tr(n.content) }}</p>
    </section>
    <div class="bottom-space" />
  </div>
</template>

<style scoped>
.notices {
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
.top .all {
  font-size: 13px;
  color: var(--primary);
  width: 64px;
  text-align: right;
}
.top .all:disabled {
  color: var(--text-3);
}
.types {
  display: flex;
  gap: 8px;
  padding: 10px 12px 0;
  overflow-x: auto;
}
.types button {
  flex: none;
  position: relative;
  padding: 6px 14px;
  border-radius: 16px;
  background: var(--card);
  color: var(--text-2);
  font-size: 13px;
}
.types button.on {
  background: var(--primary);
  color: #fff;
}
.badge {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 8px;
  background: #f04848;
  color: #fff;
  font-size: 10px;
  font-style: normal;
  line-height: 16px;
}
.item {
  margin: 10px 12px 0;
  padding: 12px;
  cursor: pointer;
}
.row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
}
.row b {
  flex: 1;
}
.row b.imp {
  color: #f04848;
}
.dot {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #f04848;
}
.tag {
  flex: none;
  font-size: 10px;
  padding: 1px 5px;
  border-radius: 4px;
  color: #fff;
  background: var(--primary);
}
.tag.match {
  background: #19b26b;
}
.tag.promo {
  background: #ff7a18;
}
.arrow {
  color: var(--text-3);
}
.time {
  display: block;
  margin-top: 4px;
  font-size: 11px;
  color: var(--text-3);
}
p {
  margin: 10px 0 0;
  padding-top: 10px;
  border-top: 1px solid var(--line);
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-2);
}
.empty {
  padding: 60px 0;
  text-align: center;
  color: var(--text-3);
}
.bottom-space {
  height: 40px;
}
</style>
