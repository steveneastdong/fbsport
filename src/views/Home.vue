<script setup>
import { ES_GAMES } from '../mock/esports'
import { dateKey } from '../utils/calendar'
import { dayCounts, leagueGroups, leagueKey } from '../utils/fixtures'
import LeagueFilter from '../components/LeagueFilter.vue'
import { computed, onActivated, onDeactivated, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAppStore } from '../stores/app'
import { formatLeft, formatTime, outrightFav, ODDS_FORMATS } from '../utils/odds'
import Icon from '../components/Icon.vue'
import TeamLogo from '../components/TeamLogo.vue'
import MatchCard from '../components/MatchCard.vue'
import AppHeader from '../components/AppHeader.vue'
import NoticeBar from '../components/NoticeBar.vue'
import { PROMOS } from '../mock/notices'

defineOptions({ name: 'Home' })

const store = useAppStore()
const router = useRouter()
const route = useRoute()

const TABS = [
  { key: 'live', label: 'In-Play' },
  { key: 'today', label: 'Today' },
  { key: 'early', label: 'Early' },
  { key: 'parlay', label: 'Parlay' },
  { key: 'guess', label: 'For You' },
  { key: 'hot', label: 'Popular' },
  { key: 'fav', label: 'Favorites' },
  { key: 'outright', label: 'Outrights' },
]
const tab = ref(route.query.tab || 'live')
// 支持 Banner / 公告跳转到指定标签：/?tab=today
watch(
  () => route.query.tab,
  (t) => { if (route.name === 'home' && TABS.some(x => x.key === t)) tab.value = t },
)
const sportId = ref(0) // 0 = 全部
// 排序与侧边菜单「排序」是同一项设置
const sortBy = computed({
  get: () => store.settings.sortBy,
  set: (v) => {
    store.settings.sortBy = v
    store.persist()
  },
})
// 亚洲版：让球/大小优先 + 香港盘；国际版：独赢优先 + 欧洲盘（之后仍可单独改赔率格式）
const isAsia = computed(() => store.settings.listMarket !== '1x2')
function toggleVersion() {
  const asia = !isAsia.value
  store.settings.listMarket = asia ? 'hcp' : '1x2'
  store.settings.oddsFormat = asia ? 'hk' : 'eu'
  store.persist()
  store.showToast(asia ? 'Switched to Asian view' : 'Switched to International view')
}
const fmtOpen = ref(false)
const fmtLabel = computed(() => ODDS_FORMATS.find((f) => f.value === store.settings.oddsFormat)?.label)
function setFormat(v) {
  store.settings.oddsFormat = v
  store.persist()
  fmtOpen.value = false
}
const selectedDay = ref('')
const sports = [...store.sports, ...ES_GAMES.map(g => ({ ...g, icon: 'esport' }))]
const inSport = m => !sportId.value || (sportId.value === 'es' ? m.section === 'esports' : sportId.value === m.sportId)
const collapsed = ref(new Set())
const leagueFilter = ref(null) // null = 全部；Set = 选中的联赛
const filterOpen = ref(false)


// 猜你喜欢：按投注过的联赛、关注、热门度打分，再加一点随机；「换一批」换随机种子
const GUESS_SIZE = 50
const guessBatch = ref(0)
const guessIds = computed(() => {
  const betLeagues = new Set(store.records.flatMap((r) => r.legs.map((l) => l.league)))
  const favLeagues = new Set(store.matches.filter((m) => store.favorites.includes(m.id)).map((m) => m.league))
  const prev = guessBatch.value > 0 ? guessPrev.value : new Set()
  const rnd = (id) => {
    const x = Math.sin(id * 9301 + guessBatch.value * 49297) * 233280
    return x - Math.floor(x)
  }
  return new Set(
    store.matches
      .filter((m) => !m.outright && m.status !== 'finished')
      .map((m) => ({
        id: m.id,
        score:
          (betLeagues.has(m.league) ? 2 : 0) + (favLeagues.has(m.league) ? 1.5 : 0) + (m.hot ? 1 : 0) +
          (m.status === 'live' ? 0.5 : 0) + rnd(m.id) * 3 - (prev.has(m.id) ? 2 : 0),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, GUESS_SIZE)
      .map((x) => x.id),
  )
})
const guessPrev = ref(new Set())
function nextBatch() {
  guessPrev.value = new Set(guessIds.value)
  guessBatch.value++
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

// 热门：第二行改为热门联赛
const hotLeague = ref('')
const hotLeagues = computed(() => {
  const map = new Map()
  for (const m of store.matches) if (inTab(m, 'hot')) map.set(m.league, { name: m.league, color: m.leagueColor, count: (map.get(m.league)?.count || 0) + 1 })
  return [...map.values()].sort((a, b) => b.count - a.count)
})

function inTab(m, t) {
  if (m.status === 'finished') return false
  if (t === 'outright') return !!m.outright
  if (m.outright) return false
  if (t === 'live') return m.status === 'live'
  if (t === 'today') return m.status === 'today'
  if (t === 'early') return m.status === 'early'
  if (t === 'parlay') return m.status !== 'live'
  if (t === 'fav') return store.favorites.includes(m.id)
  if (t === 'guess') return guessIds.value.has(m.id)
  if (t === 'hot') return !!m.hot
  return true
}
const tabCounts = computed(() => Object.fromEntries(TABS.map(({ key }) => [key, store.matches.filter(m => inTab(m, key)).length])))

const tabMatches = computed(() => store.matches.filter((m) => inTab(m, tab.value)))
const sportCounts = computed(() => {
  const c = {}
  for (const m of tabMatches.value) {
    const id = m.section === 'esports' ? 'es' : m.sportId
    c[id] = (c[id] || 0) + 1
  }
  return c
})
const sportTabs = computed(() => [
  { id: 0, name: 'All', icon: 'all', count: tabMatches.value.length },
  ...[...store.sports.slice(0, 2), { id: 'es', name: 'Esports', icon: 'esport' }, ...store.sports.slice(2)]
    .map(s => ({ ...s, count: sportCounts.value[s.id] || 0 }))
    .filter(s => tab.value !== 'live' || s.count || s.id === sportId.value),
])

watch(tab, () => {
  sportId.value = 0
  hotLeague.value = ''
  selectedDay.value = ''
  leagueFilter.value = null
  window.scrollTo({ top: 0 })
})
watch(sportId, () => { selectedDay.value = '' })
watch([sportId, selectedDay, hotLeague, guessBatch], () => { leagueFilter.value = null })

const bySport = computed(() => tabMatches.value.filter(inSport)
  .filter(m => tab.value !== 'hot' || !hotLeague.value || m.league === hotLeague.value))
const dates = computed(() => tab.value === 'early' ? dayCounts(bySport.value, dateKey) : [])
watch(dates, days => {
  if (!days.some(([d]) => d === selectedDay.value)) selectedDay.value = ''
})
const candidates = computed(() => selectedDay.value
  ? bySport.value.filter(m => dateKey(m.startTime) === selectedDay.value)
  : bySport.value)
const filterGroups = computed(() => leagueGroups(candidates.value, sports))
const visible = computed(() => candidates.value.filter(m => !leagueFilter.value || leagueFilter.value.has(leagueKey(m))))
const limit = ref(50)
watch([tab, sportId, selectedDay, leagueFilter, hotLeague, sortBy], () => {
  limit.value = 50
  if (route.name === 'home' && showTop.value) window.scrollTo({ top: 0 })
})
const ordered = computed(() => {
  const order = new Map(sports.map((s, index) => [s.id, index]))
  return [...visible.value].sort((a, b) => order.get(a.sportId) - order.get(b.sportId)
    || (sortBy.value === 'league' && a.league.localeCompare(b.league)) || a.startTime - b.startTime)
})
const displayed = computed(() => ordered.value.slice(0, limit.value))

// 分组：运动 → 联赛 → 比赛
const groups = computed(() => {
  const bySport = []
  for (const s of sports) {
    const list = displayed.value.filter((m) => m.sportId === s.id)
    if (!list.length) continue
    const leagues = []
    if (sortBy.value === 'league') {
      const map = new Map()
      for (const m of list) {
        if (!map.has(m.league)) map.set(m.league, { key: s.id + m.league, name: m.league, color: m.leagueColor, matches: [] })
        map.get(m.league).matches.push(m)
      }
      leagues.push(...map.values())
    } else {
      for (const m of list) leagues.push({ key: 'm' + m.id, name: m.league, color: m.leagueColor, matches: [m] })
    }
    bySport.push({ sport: s, count: visible.value.filter(m => m.sportId === s.id).length, leagues })
  }
  return bySport
})

const outrightGroups = computed(() =>
  sports
    .map((s) => ({ sport: s, list: visible.value.filter((m) => m.outright && m.sportId === s.id) }))
    .filter((g) => g.list.length),
)

function toggleLeague(key) {
  const s = new Set(collapsed.value)
  s.has(key) ? s.delete(key) : s.add(key)
  collapsed.value = s
}
const allCollapsed = computed(() => groups.value.length && groups.value.every((g) => g.leagues.every((l) => collapsed.value.has(l.key))))
function toggleAll() {
  if (allCollapsed.value) collapsed.value = new Set()
  else collapsed.value = new Set(groups.value.flatMap((g) => g.leagues.map((l) => l.key)))
}

function applyFilter(selection) {
  leagueFilter.value = selection
  filterOpen.value = false
  window.scrollTo({ top: 0 })
}

// 顶部推荐赛事轮播
const featured = computed(() => store.matches.filter((m) => m.hot && !m.section && !m.outright && m.status !== 'finished').slice(0, 8))
// 轮播：活动 Banner 在前，推荐赛事在后
const slides = computed(() => [
  ...PROMOS.map((p) => ({ key: `p-${p.id}`, promo: p })),
  ...featured.value.map((m) => ({ key: m.id, match: m })),
])
function openSlide(s) {
  if (s.promo) router.push({ name: 'promo', params: { id: s.promo.id } })
  else router.push({ name: 'match', params: { id: s.match.id } })
}
const slide = ref(0)
const banner = ref(null)
let timer
function onBannerScroll(e) {
  slide.value = Math.round(e.target.scrollLeft / e.target.clientWidth)
}
function startAuto() {
  clearInterval(timer)
  timer = setInterval(() => {
    const el = banner.value
    if (!el || !slides.value.length || el.matches(':hover')) return
    const next = (slide.value + 1) % slides.value.length
    el.scrollTo({ left: next * el.clientWidth, behavior: 'smooth' })
  }, 4000)
}
const showTop = ref(false)
const compact = ref(false)
const onScroll = () => {
  showTop.value = window.scrollY > 600
  if (window.scrollY > 225) compact.value = true
  else if (window.scrollY < 165) compact.value = false
  if (window.scrollY + window.innerHeight > document.documentElement.scrollHeight - 450 && limit.value < visible.value.length) limit.value += 50
}
onActivated(() => {
  startAuto()
  window.addEventListener('scroll', onScroll, { passive: true })
  requestAnimationFrame(onScroll)
})
onDeactivated(() => {
  clearInterval(timer)
  window.removeEventListener('scroll', onScroll)
})

const scrollTop = () => window.scrollTo({ top: 0, behavior: 'smooth' })
const sportIcon = (id) => sports.find((s) => s.id === id)?.icon
</script>

<template>
  <div class="home" :class="{ compact }">
    <AppHeader />

    <nav class="tabs no-scrollbar">
      <button v-for="t in TABS" :key="t.key" :class="{ on: tab === t.key }" @click="tab = t.key">
        {{ $t(t.label) }} <small class="num">{{ tabCounts[t.key] }}</small>
      </button>
    </nav>

    <!-- 活动 Banner + 推荐赛事 -->
    <div class="banner-wrap">
      <NoticeBar tone="cell" />
      <div ref="banner" class="banner no-scrollbar" @scroll.passive="onBannerScroll">
        <template v-for="s in slides" :key="s.key">
        <div v-if="s.promo" class="slide promo" :style="{ background: s.promo.bg }" @click="openSlide(s)">
          <span class="ptag">{{ $tr(s.promo.tag) }}</span>
          <b class="ptitle">{{ $tr(s.promo.title) }}</b>
          <span class="psub">{{ $tr(s.promo.sub) }}</span>
          <span class="pcta" @click.stop="router.push(s.promo.link)">{{ $tr(s.promo.cta) }} <Icon name="right" :size="12" /></span>
          <Icon :name="s.promo.icon" :size="104" class="part" />
        </div>
        <div v-else class="slide" @click="openSlide(s)">
          <template v-for="m in [s.match]" :key="m.id">
          <div class="lg"><Icon :name="sportIcon(m.sportId)" :size="15" /> <span class="ellipsis">{{ $t(m.league) }}</span><span class="st" v-if="m.status === 'live'">{{ $t(m.period) }}</span></div>
          <div class="vs">
            <div class="t"><TeamLogo :name="m.home" :size="46" /><span class="ellipsis">{{ $t(m.home) }}</span></div>
            <div class="mid">
              <template v-if="m.status === 'live'">
                <small class="num">{{ $t(m.clockLabel || m.period) }}</small>
                <b class="num">{{ m.score ? `${m.score[0]} - ${m.score[1]}` : 'VS' }}</b>
              </template>
              <template v-else>
                <small class="num">{{ formatTime(m.startTime) }}</small>
                <b>VS</b>
              </template>
            </div>
            <div class="t"><TeamLogo :name="m.away" :size="46" /><span class="ellipsis">{{ $t(m.away) }}</span></div>
          </div>
          </template>
        </div>
        </template>
      </div>
      <div class="bdots"><i v-for="(s, i) in slides" :key="s.key" :class="{ on: slide === i }" /></div>
    </div>

    <div class="controls">
    <!-- 运动分类 -->
    <div v-if="tab === 'hot'" class="sports no-scrollbar">
      <button :class="{ on: !hotLeague }" @click="hotLeague = ''">
        <span class="ic"><Icon name="fire" :size="24" /></span>
        <span class="nm">{{ $t('All') }} <small class="num">{{ tabMatches.length }}</small></span>
      </button>
      <button v-for="l in hotLeagues" :key="l.name" :class="{ on: hotLeague === l.name }" @click="hotLeague = l.name">
        <span class="ic"><i class="hl-badge" :style="{ background: l.color }">{{ l.name.slice(0, 1) }}</i></span>
        <span class="nm">{{ $t(l.name) }} <small class="num">{{ l.count }}</small></span>
      </button>
    </div>
    <div v-else class="sports no-scrollbar">
      <button v-for="s in sportTabs" :key="s.id" :class="{ on: sportId === s.id, zero: !s.count }" @click="sportId = s.id">
        <span class="ic"><Icon :name="s.icon" :size="26" /></span>
        <span class="nm">{{ $t(s.name) }} <small class="num">{{ s.count }}</small></span>
      </button>
    </div>

    <div v-if="dates.length" class="day-strip no-scrollbar">
      <button :class="{ on: !selectedDay }" @click="selectedDay = ''">{{ $t('All dates') }}</button>
      <button v-for="[d, count] in dates" :key="d" :class="{ on: selectedDay === d }" @click="selectedDay = d">
        {{ d.slice(5).split('-').reverse().join('/') }} ({{ count }})
      </button>
    </div>
      <!-- 筛选栏 -->
      <div class="filter">
        <button :aria-label="$t('Search')" @click="router.push('/search')"><Icon name="search" :size="18" /></button>
        <span class="sep" />
        <button v-if="tab === 'guess'" class="batch" @click="nextBatch"><Icon name="refresh" :size="14" /> {{ $t('Refresh picks') }}</button>
        <button v-else class="sort" @click="sortBy = sortBy === 'time' ? 'league' : 'time'">
          <span :class="{ on: sortBy === 'time' }">{{ $t('Time') }}</span>
          <Icon name="swap" :size="14" />
          <span :class="{ on: sortBy === 'league' }">{{ $t('League') }}</span>
        </button>
        <span class="sp" />
        <button class="ver" @click="toggleVersion">{{ $t(isAsia ? 'Asian View' : 'International View') }} <Icon name="swap" :size="12" /></button>
        <div class="fmt">
          <button @click="fmtOpen = !fmtOpen">{{ $t(fmtLabel) }} <Icon :name="fmtOpen ? 'up' : 'down'" :size="12" /></button>
          <template v-if="fmtOpen">
            <div class="fmt-mask" @click="fmtOpen = false" />
            <div class="fmt-menu">
              <button @click="toggleVersion(); fmtOpen = false">{{ $t(isAsia ? 'International View' : 'Asian View') }}</button>
              <button v-for="f in ODDS_FORMATS" :key="f.value" :class="{ on: store.settings.oddsFormat === f.value }" @click="setFormat(f.value)">{{ $t(f.label) }}</button>
            </div>
          </template>
        </div>
        <span class="sep" />
        <button @click="filterOpen = true" :class="{ on: leagueFilter }">{{ $t('Filter') }}</button>
        <span class="sep" />
        <button @click="toggleAll" :aria-label="$t('Toggle all')"><Icon :name="allCollapsed ? 'double-down' : 'double-up'" :size="18" /></button>
      </div>
    </div>
    <div class="list-wrap">
      <div v-if="tab === 'guess'" class="hint">{{ $t("Picked for you based on your bets, favorites and what's trending") }}</div>
      <div v-if="tab === 'parlay'" class="hint">{{ $t('Parlay: pick 2 or more selections from different matches to combine them in the bet slip.') }}</div>

      <template v-if="tab === 'outright'">
        <div v-for="g in outrightGroups" :key="g.sport.id" class="sport-group">
          <div class="sg-title"><Icon :name="g.sport.icon" :size="16" /> {{ $t(g.sport.name) }} [{{ g.list.length }}]</div>
          <div class="card out-list">
            <div v-for="m in g.list" :key="m.id" class="out-row" @click="router.push({ name: 'match', params: { id: m.id } })">
              <i class="lg-badge" :style="{ background: m.leagueColor }" />
              <div class="out-info">
                <b class="ellipsis">{{ $t(m.league) }}</b>
                <small v-if="m.status === 'closed'">{{ $t('Closed · {time}', { time: formatTime(m.startTime) }) }}</small>
                <small v-else>{{ $t('Closes {time} · {left} left', { time: formatTime(m.startTime, false), left: formatLeft(m.startTime - store.now) }) }}</small>
              </div>
              <span v-if="m.status === 'closed'" class="out-fav champ"><Icon name="trophy" :size="13" /> {{ $t(m.result.ranking[0]) }}</span>
              <span v-else class="out-fav">{{ $t('Popular: {team} @{odds}', { team: outrightFav(m).name, odds: outrightFav(m).odds.toFixed(2) }) }}</span>
              <Icon name="right" :size="16" class="lg-arrow" />
            </div>
          </div>
        </div>
      </template>
      <template v-else>
      <div v-for="g in groups" :key="g.sport.id" class="sport-group">
        <div class="sg-title"><Icon :name="g.sport.icon" :size="16" /> {{ $t(g.sport.name) }} [{{ g.count }}]</div>
        <div v-for="lg in g.leagues" :key="lg.key" class="league card">
          <div class="lg-head" @click="toggleLeague(lg.key)">
            <TeamLogo :name="lg.name" :size="18" />
            <span class="ellipsis">{{ $t(lg.name) }}</span>
            <small v-if="collapsed.has(lg.key)" class="lg-count">{{ lg.matches.length }}</small>
            <Icon :name="collapsed.has(lg.key) ? 'down' : 'up'" :size="16" class="lg-arrow" />
          </div>
          <template v-if="!collapsed.has(lg.key)">
            <MatchCard v-for="m in lg.matches" :key="m.id" :match="m" />
          </template>
        </div>
      </div>

      </template>
      <div v-if="tab === 'outright' ? !outrightGroups.length : !groups.length" class="empty">
        <Icon name="search" :size="40" />
        <p>{{ tab === 'fav' ? $t('No favorites yet. Tap the ☆ on a match to follow it') : $t('No matches') }}</p>
      </div>
      <button v-if="tab !== 'outright' && limit < visible.length" class="load-more" @click="limit += 50">{{ $t('Show more') }}</button>
      <div class="bottom-space" :class="{ extra: store.slip.length }" />
    </div>

    <nav class="actions" :class="{ raised: store.slip.length }">
      <button @click="router.push('/records')"><Icon name="records" :size="19" />{{ $t('My Bets') }}</button>
      <button v-if="['early','today','parlay','guess','hot'].includes(tab)" class="insights" @click="router.push('/insights')">
        <Icon name="fire" :size="20" />{{ $t('AI insights') }}
      </button>
      <button v-if="showTop" :aria-label="$t('Back to top')" @click="scrollTop"><Icon name="top" :size="20" /></button>
    </nav>
    <LeagueFilter v-if="filterOpen" :groups="filterGroups" :selected="leagueFilter" @close="filterOpen = false" @apply="applyFilter" />
  </div>
</template>

<style scoped>
.tabs {
  position: sticky;
  top: 0;
  z-index: 19;
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding: 6px 8px 10px;
  background: var(--card);
}
.tabs button {
  flex-shrink: 0;
  height: 36px;
  padding: 0 16px;
  border-radius: 18px;
  background: var(--card);
  border: 1px solid var(--line);
  font-size: 17px;
  font-weight: 600;
}
.tabs button small {
  font-size: 12px;
  font-weight: 500;
}
.tabs button.on {
  background: var(--primary);
  border-color: var(--primary);
  color: #fff;
}
.banner-wrap {
  background: var(--card);
  padding: 0 8px 6px;
  position: relative;
}
.banner {
  display: flex;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  border-radius: 10px;
}
.slide {
  flex: 0 0 100%;
  scroll-snap-align: start;
  height: 136px;
  padding: 10px 14px;
  color: #fff;
  cursor: pointer;
  background:
    repeating-linear-gradient(135deg, rgba(255, 255, 255, 0.03) 0 10px, transparent 10px 20px),
    linear-gradient(135deg, var(--hero), var(--hero-2));
}
.slide.promo {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 14px 16px;
}
.ptag {
  font-size: 11px;
  padding: 1px 8px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.22);
}
.ptitle {
  font-size: 22px;
  letter-spacing: 1px;
}
.psub {
  font-size: 12px;
  opacity: 0.9;
}
.pcta {
  margin-top: 6px;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 14px;
  background: #fff;
  color: #222;
  font-weight: 600;
  position: relative;
  z-index: 1;
}
.part {
  position: absolute;
  right: 6px;
  bottom: -14px;
  opacity: 0.22;
}
.lg {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  opacity: 0.85;
}
.lg .st {
  margin-left: auto;
}
.vs {
  display: flex;
  align-items: center;
  margin-top: 8px;
}
.vs .t {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  font-weight: 700;
  font-size: 14px;
}
.vs .t span {
  max-width: 100%;
}
.mid {
  width: 90px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.mid b {
  font-size: 24px;
}
.bdots {
  position: absolute;
  bottom: 12px;
  left: 0;
  right: 0;
  display: flex;
  justify-content: center;
  gap: 4px;
}
.bdots i {
  width: 10px;
  height: 3px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.3);
}
.bdots i.on {
  background: #fff;
  width: 16px;
}
.sports {
  display: flex;
  overflow-x: auto;
  gap: 4px;
  padding: 8px 6px 10px;
  background: var(--card);
}
.sports button {
  flex-shrink: 0;
  min-width: 82px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  color: var(--text);
  position: relative;
  padding-bottom: 4px;
}
.sports .ic {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}
.sports .nm {
  font-size: 15px;
  white-space: nowrap;
}
.sports small {
  background: var(--cell);
  border-radius: 4px;
  padding: 0 4px;
  font-size: 12px;
}
.sports button.on .ic {
  background: var(--primary);
  color: #fff;
}
.sports button.on .nm {
  font-weight: 700;
}
.sports button.on::after {
  content: '';
  position: absolute;
  bottom: -2px;
  left: 18%;
  right: 18%;
  height: 4px;
  border-radius: 0 0 50% 50%;
  border-bottom: 3px solid #f5b623;
}
.sports button.zero {
  opacity: 0.45;
}
.list-wrap {
  padding: 0 8px;
}
.filter {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 46px;
  color: var(--text-2);
  font-size: 14px;
}
.filter button {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.filter button.on {
  color: var(--primary);
}
.filter .ver,
.filter .fmt > button {
  font-size: 13px;
}
.fmt {
  position: relative;
}
.fmt-mask {
  position: fixed;
  inset: 0;
  z-index: 20;
}
.fmt-menu {
  position: absolute;
  right: 0;
  top: 28px;
  z-index: 21;
  background: var(--card);
  border-radius: 8px;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.15);
  padding: 4px 0;
  min-width: 96px;
  display: flex;
  flex-direction: column;
}
.fmt-menu button {
  padding: 8px 14px;
  font-size: 13px;
  white-space: nowrap;
}
.sort span {
  color: var(--text-3);
}
.sort span.on {
  color: var(--text);
  font-weight: 700;
}
.sep {
  width: 1px;
  height: 14px;
  background: var(--line);
}
.sp {
  flex: 1;
}
.hint {
  font-size: 12px;
  color: var(--primary);
  background: var(--primary-weak);
  padding: 8px 10px;
  border-radius: 8px;
  margin-bottom: 8px;
}
.sg-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 700;
  font-size: 16px;
  padding: 8px 4px;
  border-left: 3px solid var(--primary);
  padding-left: 8px;
  color: var(--text);
}
.sg-title :deep(.icon) {
  color: var(--primary);
}
.league {
  margin-bottom: 8px;
  overflow: hidden;
}
.lg-head {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 12px;
  font-size: 15px;
  cursor: pointer;
}
.lg-badge {
  width: 18px;
  height: 18px;
  border-radius: 5px;
  flex-shrink: 0;
}
.lg-count {
  background: var(--cell);
  border-radius: 4px;
  padding: 0 5px;
  font-size: 12px;
  color: var(--text-2);
}
.lg-arrow {
  margin-left: auto;
  color: var(--text-3);
}
.hl-badge {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  color: #fff;
  font-style: normal;
  font-weight: 700;
  font-size: 15px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.batch {
  color: var(--primary);
}
.out-list {
  margin-bottom: 8px;
  overflow: hidden;
}
.out-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border-top: 1px solid var(--line);
  cursor: pointer;
}
.out-row:first-child {
  border-top: 0;
}
.out-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.out-info b {
  font-size: 15px;
}
.out-info small {
  font-size: 12px;
  color: var(--text-3);
}
.out-fav.champ {
  color: #e0a100;
  font-weight: 600;
}
.out-fav {
  font-size: 12px;
  color: var(--primary);
  white-space: nowrap;
}
.empty {
  text-align: center;
  color: var(--text-3);
  padding: 60px 20px;
}
.bottom-space { height: calc(64px + var(--safe-bottom)); }
.bottom-space.extra { height: calc(132px + var(--safe-bottom)); }
.actions {
  position: fixed;
  z-index: 21;
  left: 50%;
  transform: translateX(-50%);
  width: min(100%, 540px);
  bottom: 0;
  display: flex;
  background: var(--card);
  border-top: 1px solid var(--line);
  padding-bottom: var(--safe-bottom);
  box-shadow: 0 -4px 12px #2437710c;
}
.actions.raised { padding-bottom: calc(68px + var(--safe-bottom)); }
.actions button {
  flex: 1;
  height: 46px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  color: #3553d5;
  font-size: 13px;
  font-weight: 600;
}
.actions .insights { color: #7341cc; }
html[data-theme="dark"] .actions button { color: #96abff; }
html[data-theme="dark"] .actions .insights { color: #c2a8ff; }
.actions button[aria-label] { flex: 0 0 50px; }
.home :deep(header.top) { position: relative; }
.controls { position: sticky; top: 52px; z-index: 18; background: var(--bg); }
.compact .sports .ic { display: none; }
.compact .sports { padding-block: 7px; }
.compact .sports .nm { font-size: 13px; }
.filter { padding: 0 10px; font-size: 12px; gap: 6px; height: 40px; }
.filter button { font-size: 12px; white-space: nowrap; min-height: 32px; }
.filter .ver, .filter .fmt > button { font-size: 11px; }
@media (max-width: 470px) {
  .filter > .ver { display: none; }
  .filter .fmt > button { max-width: 90px; overflow: hidden; }
}
</style>
