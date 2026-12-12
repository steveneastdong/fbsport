<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAppStore } from '../stores/app'
import { formatDateTime } from '../utils/odds'

// 重要公告：未读时登录后弹出一次
const store = useAppStore()
const router = useRouter()
const closed = ref(false)
const notice = computed(() => (closed.value ? null : store.unreadNotices.find((n) => n.popup)))
function ok() {
  store.readNotice(notice.value.id)
  closed.value = true
}
function more() {
  ok()
  router.push({ name: 'notices' })
}
</script>

<template>
  <transition name="fade">
    <div v-if="notice" class="mask">
      <div class="box" role="dialog" aria-modal="true">
        <div class="head">{{ $t('Important Notice') }}</div>
        <b class="title">{{ $tr(notice.title) }}</b>
        <small class="time num">{{ formatDateTime(notice.time).slice(0, 16) }}</small>
        <p>{{ $tr(notice.content) }}</p>
        <div class="btns">
          <button class="ghost" @click="more">{{ $t('View all') }}</button>
          <button class="primary" @click="ok">{{ $t('Got it') }}</button>
        </div>
      </div>
    </div>
  </transition>
</template>

<style scoped>
.mask {
  position: fixed;
  inset: 0;
  z-index: 300;
  background: rgba(0, 0, 0, 0.55);
  display: grid;
  place-items: center;
  padding: 24px;
}
.box {
  width: 100%;
  max-width: 320px;
  border-radius: 16px;
  background: var(--card);
  color: var(--text);
  overflow: hidden;
  text-align: center;
}
.head {
  padding: 14px;
  color: #fff;
  font-weight: 600;
  background: linear-gradient(120deg, var(--primary), #7b5cff);
}
.title {
  display: block;
  margin: 16px 18px 2px;
  font-size: 15px;
}
.time {
  color: var(--text-3);
  font-size: 11px;
}
p {
  margin: 10px 18px 18px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-2);
  text-align: left;
}
.btns {
  display: grid;
  grid-template-columns: 1fr 1fr;
  border-top: 1px solid var(--line);
}
.btns button {
  height: 46px;
  font-size: 14px;
}
.ghost {
  color: var(--text-2);
  border-right: 1px solid var(--line) !important;
}
.primary {
  color: var(--primary);
  font-weight: 600;
}
</style>
