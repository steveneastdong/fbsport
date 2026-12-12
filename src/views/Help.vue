<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HELP } from '../mock/help'
import { pick } from '../i18n'
import Icon from '../components/Icon.vue'
import HcpCalc from '../components/help/HcpCalc.vue'
import OddsConvert from '../components/help/OddsConvert.vue'

const route = useRoute()
const router = useRouter()
const tab = ref(route.query.tab === 'guides' ? 'guides' : 'rules')
const group = ref('all')
const keyword = ref('')
const open = ref(new Set(route.query.sec ? [route.query.sec] : []))

const RULES = computed(() => pick(HELP).RULES)
const RULE_GROUPS = computed(() => pick(HELP).RULE_GROUPS)
const GUIDES = computed(() => pick(HELP).GUIDES)
const text = (r) => [r.title, ...r.blocks.flatMap((b) => [b.p, ...(b.ul || []), b.note, ...(b.table?.rows.flat() || [])])].filter(Boolean).join(' ')
const rules = computed(() => {
  const k = keyword.value.trim()
  return RULES.value.filter((r) => (group.value === 'all' || r.group === group.value) && (!k || text(r).toLowerCase().includes(k.toLowerCase())))
})
// 搜索时自动展开匹配项
watch(keyword, (k) => {
  if (k.trim()) open.value = new Set(rules.value.map((r) => r.id))
})
function toggle(id) {
  const s = new Set(open.value)
  s.has(id) ? s.delete(id) : s.add(id)
  open.value = s
}
function setTab(t) {
  tab.value = t
  router.replace({ query: { tab: t } })
}
// 高亮关键词
function hl(str) {
  const esc = (x) => x.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  const k = keyword.value.trim()
  if (!k) return esc(str)
  const re = new RegExp(esc(k).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')
  return esc(str).replace(re, (m) => `<mark>${m}</mark>`)
}
async function scrollToSec() {
  const id = route.query.sec
  if (!id) return
  await nextTick()
  // 等路由 scrollBehavior（回到顶部）执行完再定位
  setTimeout(() => document.getElementById(`rule-${id}`)?.scrollIntoView({ block: 'start' }), 80)
}
onMounted(scrollToSec)
watch(
  () => route.query.sec,
  (id) => {
    if (!id) return
    tab.value = 'rules'
    open.value = new Set([...open.value, id])
    scrollToSec()
  },
)
</script>

<template>
  <div class="help">
    <header class="top">
      <button @click="router.back()"><Icon name="back" :size="24" /></button>
      <b>{{ $t('Help Center') }}</b>
      <span class="sp" />
    </header>
    <div class="seg">
      <button :class="{ on: tab === 'rules' }" @click="setTab('rules')">{{ $t('Sports Rules') }}</button>
      <button :class="{ on: tab === 'guides' }" @click="setTab('guides')">{{ $t('Betting Guide') }}</button>
    </div>

    <template v-if="tab === 'rules'">
      <div class="search">
        <Icon name="search" :size="16" />
        <input v-model="keyword" :placeholder="$t('Search rules: push, parlay, cash out')" />
        <button v-if="keyword" @click="keyword = ''"><Icon name="close" :size="14" /></button>
      </div>
      <nav class="groups no-scrollbar">
        <button :class="{ on: group === 'all' }" @click="group = 'all'">{{ $t('All') }}</button>
        <button v-for="g in RULE_GROUPS" :key="g.key" :class="{ on: group === g.key }" @click="group = g.key">{{ g.label }}</button>
      </nav>
      <div v-if="!rules.length" class="empty">{{ $t('No matching rules found') }}</div>
      <section v-for="r in rules" :id="`rule-${r.id}`" :key="r.id" class="card rule">
        <button class="r-head" :aria-expanded="open.has(r.id)" @click="toggle(r.id)">
          <b v-html="hl(r.title)" />
          <small>{{ RULE_GROUPS.find((g) => g.key === r.group)?.label }}</small>
          <Icon :name="open.has(r.id) ? 'up' : 'down'" :size="14" />
        </button>
        <div v-if="open.has(r.id)" class="r-body">
          <template v-for="(b, i) in r.blocks" :key="i">
            <p v-if="b.p" v-html="hl(b.p)" />
            <ul v-if="b.ul"><li v-for="(x, j) in b.ul" :key="j" v-html="hl(x)" /></ul>
            <table v-if="b.table">
              <thead><tr><th v-for="h in b.table.head" :key="h">{{ h }}</th></tr></thead>
              <tbody><tr v-for="(row, j) in b.table.rows" :key="j"><td v-for="(c, k) in row" :key="k" v-html="hl(c)" /></tr></tbody>
            </table>
            <p v-if="b.note" class="note" v-html="hl(b.note)" />
            <HcpCalc v-if="b.tool === 'hcp'" />
            <OddsConvert v-if="b.tool === 'odds'" />
          </template>
        </div>
      </section>
    </template>

    <template v-else>
      <div class="guides">
        <button v-for="g in GUIDES" :key="g.id" class="card guide" @click="router.push({ name: 'guide', params: { id: g.id } })">
          <span class="ic"><Icon :name="g.icon" :size="22" /></span>
          <span class="txt"><b>{{ g.title }}</b><small>{{ g.sub }} · {{ $t('{n} steps', { n: g.steps.length }) }}</small></span>
          <Icon name="right" :size="14" class="arr" />
        </button>
      </div>
    </template>
    <div class="bottom-space" />
  </div>
</template>

<style scoped>
.help {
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
.seg {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
  margin: 10px 12px 0;
  padding: 3px;
  border-radius: 12px;
  background: var(--card);
}
.seg button {
  height: 34px;
  border-radius: 9px;
  color: var(--text-2);
  font-size: 14px;
}
.seg button.on {
  background: var(--primary);
  color: #fff;
  font-weight: 600;
}
.search {
  margin: 10px 12px 0;
  display: flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 12px;
  border-radius: 18px;
  background: var(--card);
  color: var(--text-3);
}
.search input {
  flex: 1;
  border: 0;
  outline: 0;
  background: none;
  color: var(--text);
  font-size: 13px;
}
.search button {
  color: var(--text-3);
  display: flex;
}
.groups {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding: 10px 12px 0;
}
.groups button {
  flex: none;
  padding: 5px 12px;
  border-radius: 14px;
  background: var(--card);
  color: var(--text-2);
  font-size: 12px;
}
.groups button.on {
  color: var(--primary);
  box-shadow: inset 0 0 0 1.5px var(--primary);
}
.rule {
  margin: 10px 12px 0;
  scroll-margin-top: 56px;
}
.r-head {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  text-align: left;
  color: var(--text);
  font-size: 14px;
}
.r-head b {
  flex: 1;
}
.r-head small {
  color: var(--text-3);
  font-size: 11px;
}
.r-body {
  padding: 0 12px 12px;
  font-size: 13px;
  line-height: 1.75;
  color: var(--text-2);
}
.r-body p {
  margin: 0 0 6px;
}
.r-body ul {
  margin: 0 0 6px;
  padding-left: 18px;
}
.r-body li + li {
  margin-top: 4px;
}
.r-body table {
  width: 100%;
  border-collapse: collapse;
  margin: 4px 0 8px;
  font-size: 12px;
}
.r-body th,
.r-body td {
  padding: 6px 8px;
  border: 1px solid var(--line);
  text-align: left;
}
.r-body th {
  background: var(--cell);
  color: var(--text);
}
.note {
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(255, 170, 0, 0.1);
  color: #c27c00;
  font-size: 12px;
}
:deep(mark) {
  background: rgba(255, 200, 0, 0.45);
  color: inherit;
  border-radius: 2px;
}
.guides {
  padding: 2px 12px 0;
}
.guide {
  width: 100%;
  margin-top: 10px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 12px;
  text-align: left;
  color: var(--text);
}
.guide .ic {
  flex: none;
  width: 42px;
  height: 42px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  color: var(--primary);
  background: var(--cell);
}
.guide .txt {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 14px;
}
.guide small {
  color: var(--text-3);
  font-size: 12px;
}
.guide .arr {
  color: var(--text-3);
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
