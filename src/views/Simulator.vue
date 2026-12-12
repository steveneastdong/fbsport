<script setup>
import { computed, nextTick, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ahResult } from '../mock/engine'
import { hcpLabel, ouLabel } from '../mock/data'
import Icon from '../components/Icon.vue'
import TeamLogo from '../components/TeamLogo.vue'

// 投注模拟器（侧边菜单「试一试」）：按玩法演示不同赛果下的输赢，并附练习题
const router = useRouter()
const tab = ref('1x2') // 1x2 | hcp | ou
const quiz = ref(null) // 当前练习题
const picked = ref(-1)

const RES = {
  win: { text: 'Win (bet result)', cls: 'win' },
  half_win: { text: 'Win half', cls: 'win' },
  push: { text: 'Refund principal', cls: '' },
  half_lose: { text: 'Lose half', cls: '' },
  lose: { text: 'Lose', cls: '' },
}
const MIRROR = { win: 'lose', half_win: 'half_lose', push: 'push', half_lose: 'half_win', lose: 'win' }

// ---------- 独赢 ----------
const ROWS_1X2 = [
  { text: 'Home wins by any margin: bets on Home win, bets on Draw or Away lose.', score: [1, 0], res: ['win', 'lose', 'lose'] },
  { text: 'The match ends level: bets on Draw win, bets on Home or Away lose.', score: [0, 0], res: ['lose', 'win', 'lose'] },
  { text: 'Away wins by any margin: bets on Away win, bets on Home or Draw lose.', score: [0, 1], res: ['lose', 'lose', 'win'] },
]

// ---------- 让球（主队让 L 球）----------
const HCP_LINES = [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]
const fmt = (L) => ouLabel(L)
// 按净胜球从 0 往上扫，相同结果合并为一行
function hcpRows(L) {
  const top = Math.ceil(L) + 1
  const groups = []
  for (let m = 0; m <= top; m++) {
    const r = ahResult(m - L)
    const g = groups[groups.length - 1]
    if (g && g.res === r) g.max = m
    else groups.push({ res: r, min: m, max: m })
  }
  const loseAll = ahResult(-1 - L)
  const rows = groups.reverse().map((g) => {
    let text
    let score = [g.min, 0]
    if (g.min === 0) {
      // 包含平局的一组；若与客队赢球结果相同则一起说明
      if (g.res === loseAll) {
        text = g.max === 0 ? 'The match ends level, or Away wins' : 'Home does not win by more than {n}'
        score = [g.max, 0]
      } else text = g.max === 0 ? 'The match ends level' : 'Level, or Home wins by {n} or fewer'
    } else if (g.max === top) text = 'Home wins by {n} or more'
    else text = g.min === g.max ? 'Home wins by exactly {n}' : 'Home wins by {n} to {m}'
    return { text, n: g.min === 0 ? g.max : g.min, m: g.max, score, res: g.res }
  })
  // 客队赢球（反之亦然）
  if (rows[rows.length - 1].res !== loseAll) rows.push({ text: 'Away wins by any margin', score: [0, 1], res: loseAll })
  return rows
}
const HCP = HCP_LINES.map((L) => ({ L, rows: hcpRows(L) }))
const lineIdx = ref(0)
function goLine(i) {
  lineIdx.value = i
  nextTick(() => document.getElementById(`sim-line-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}

// ---------- 大小球：可调整总进球 ----------
const goals = ref(3)
const OU_LINES = [2.5, 2.75, 3, 3.25, 3.5]
const ouRows = computed(() => OU_LINES.map((L) => ({ L, res: ahResult(goals.value - L) })))

// ---------- 练习题 ----------
const PAIRS = [
  ['Man City', 'Liverpool'],
  ['Arsenal', 'Chelsea'],
  ['Dortmund', 'Leipzig'],
  ['Inter', 'Juventus'],
  ['AC Milan', 'Napoli'],
]
const rnd = (a) => a[Math.floor(Math.random() * a.length)]
function makeQuiz(kind) {
  const [home, away] = rnd(PAIRS)
  if (kind === '1x2') {
    const score = rnd([[2, 1], [1, 1], [0, 2], [3, 0], [2, 2]])
    const ans = score[0] > score[1] ? 0 : score[0] === score[1] ? 1 : 2
    return { kind, home, away, score, ans, options: [{ label: home, odds: 2.15 }, { label: 'Draw', odds: 3.3 }, { label: away, odds: 3.1 }] }
  }
  if (kind === 'hcp') {
    // 选一条让球线和一个比分，使其中一方全赢
    for (;;) {
      const L = rnd([0.5, 1, 1.5, 0.75, 1.25])
      const score = [Math.floor(Math.random() * 4), Math.floor(Math.random() * 2)]
      const r = ahResult(score[0] - score[1] - L)
      if (r !== 'win' && r !== 'lose') continue
      return { kind, home, away, score, L, ans: r === 'win' ? 0 : 1, res: r, options: [{ label: `${home} ${hcpLabel(-L)}`, odds: 1.95 }, { label: `${away} ${hcpLabel(L)}`, odds: 1.9 }] }
    }
  }
  for (;;) {
    const L = rnd([2.5, 1.5, 3.5])
    const score = [Math.floor(Math.random() * 4), Math.floor(Math.random() * 3)]
    const r = ahResult(score[0] + score[1] - L)
    return { kind, home, away, score, L, ans: r === 'win' ? 0 : 1, options: [{ label: `Over ${ouLabel(L)}`, odds: 1.99 }, { label: `Under ${ouLabel(L)}`, odds: 1.98 }] }
  }
}
function practice() {
  quiz.value = makeQuiz(tab.value)
  picked.value = -1
  window.scrollTo(0, 0)
}
function setTab(t) {
  tab.value = t
  quiz.value = null
  picked.value = -1
  window.scrollTo(0, 0)
}
const correct = computed(() => picked.value === quiz.value?.ans)
const total = computed(() => (quiz.value ? quiz.value.score[0] + quiz.value.score[1] : 0))
const margin = computed(() => (quiz.value ? quiz.value.score[0] - quiz.value.score[1] : 0))
</script>

<template>
  <div class="sim">
    <div class="hero">
      <header class="top">
        <button @click="router.back()"><Icon name="back" :size="24" /></button>
        <b>{{ $t('Betting Simulator') }}</b>
        <button @click="router.push('/records')"><Icon name="records" :size="22" /></button>
      </header>
      <nav class="tabs">
        <button :class="{ on: tab === '1x2' }" @click="setTab('1x2')">{{ $t('1X2') }}</button>
        <button :class="{ on: tab === 'hcp' }" @click="setTab('hcp')">{{ $t('Handicap') }}</button>
        <button :class="{ on: tab === 'ou' }" @click="setTab('ou')">{{ $t('Over/Under') }}</button>
      </nav>
      <div v-if="tab === 'hcp' && !quiz" class="chips no-scrollbar">
        <button v-for="(h, i) in HCP" :key="h.L" class="num" :class="{ on: lineIdx === i }" @click="goLine(i)">{{ fmt(h.L) }}</button>
      </div>
    </div>

    <!-- 练习题 -->
    <section v-if="quiz" class="card">
      <h3>{{ $t('Training Camp') }}</h3>
      <p class="q">
        <span class="tag">{{ $t('Single choice') }}</span>
        {{ $t('When the match ends {home} {h}-{a} {away}, which option wins in full?', { home: $t(quiz.home), away: $t(quiz.away), h: quiz.score[0], a: quiz.score[1] }) }}
      </p>
      <div v-for="(o, i) in quiz.options" :key="i" class="opt">
        <span class="letter">
          <Icon v-if="picked === i" :name="correct ? 'check' : 'close'" :size="16" :class="correct ? 'ok' : 'bad'" />
          <template v-else>{{ 'ABC'[i] }}.</template>
        </span>
        <button class="pick" :class="{ on: picked === i, right: picked >= 0 && i === quiz.ans }" :disabled="picked >= 0" @click="picked = i">
          <small>{{ $t(o.label) }} @{{ o.odds.toFixed(2) }}</small>
          <b class="num">{{ o.odds.toFixed(2) }}</b>
        </button>
      </div>
      <template v-if="picked >= 0">
        <div class="verdict" :class="{ ok: correct }">
          <Icon :name="correct ? 'smile' : 'info'" :size="18" />
          {{ $t(correct ? 'Congratulations, you have mastered it. Try it with a real bet!' : 'Not quite. Here is how it settles:') }}
        </div>
        <p class="explain">
          <template v-if="quiz.kind === '1x2'">{{ $t(margin > 0 ? 'Home wins, so only bets on {opt} win.' : margin === 0 ? 'The match is level, so only bets on {opt} win.' : 'Away wins, so only bets on {opt} win.', { opt: $t(quiz.options[quiz.ans].label) }) }}</template>
          <template v-else-if="quiz.kind === 'hcp'">{{ $t('Home goal difference {d} against a handicap of {l}: bets on {opt} win in full, the other side loses.', { d: margin, l: fmt(quiz.L), opt: $t(quiz.options[quiz.ans].label) }) }}</template>
          <template v-else>{{ $t('{n} goals in total against a line of {l}: bets on {opt} win in full, the other side loses.', { n: total, l: fmt(quiz.L), opt: $t(quiz.options[quiz.ans].label) }) }}</template>
        </p>
        <button class="primary" @click="router.push('/?tab=today')">{{ $t("Let's take a bet") }}</button>
        <button class="ghost" @click="practice">{{ $t('Next question') }}</button>
        <button class="link" @click="quiz = null">{{ $t('Back to tutorial') }}</button>
      </template>
    </section>

    <!-- 独赢 -->
    <section v-else-if="tab === '1x2'" class="card">
      <h3>{{ $t('1X2') }}<small>{{ $t('Predict the full-time result (90 minutes including injury time)') }}</small></h3>
      <div class="vs-row">
        <span class="team"><TeamLogo name="Home" :size="40" />{{ $t('Home team') }}</span>
        <span class="vs">VS</span>
        <span class="team"><TeamLogo name="Away" :size="40" />{{ $t('Away team') }}</span>
      </div>
      <template v-for="r in ROWS_1X2" :key="r.text">
        <p class="desc">{{ $t(r.text) }}</p>
        <div class="row three">
          <span><small>{{ $t('Home') }}</small><b :class="RES[r.res[0]].cls">{{ $t(RES[r.res[0]].text) }}</b></span>
          <span><small>{{ $t('Draw') }}</small><b :class="RES[r.res[1]].cls">{{ $t(RES[r.res[1]].text) }}</b></span>
          <span><small>{{ $t('Away') }}</small><b :class="RES[r.res[2]].cls">{{ $t(RES[r.res[2]].text) }}</b></span>
          <em class="score num">{{ $t('Result') }} {{ r.score[0] }} - {{ r.score[1] }}</em>
        </div>
      </template>
    </section>

    <!-- 让球 -->
    <template v-else-if="tab === 'hcp'">
      <section v-for="(h, i) in HCP" :id="`sim-line-${i}`" :key="h.L" class="card">
        <h3>{{ fmt(h.L) }}<small>{{ h.L === 0 ? $t('Level ball: no head start for either side') : $t('Home gives {l} goal(s), Away receives {l}', { l: fmt(h.L) }) }}</small></h3>
        <div class="vs-row">
          <span class="team"><TeamLogo name="Home" :size="40" />{{ $t('Home team') }}<em class="num">{{ h.L ? hcpLabel(-h.L) : '0' }}</em></span>
          <span class="vs">VS</span>
          <span class="team"><TeamLogo name="Away" :size="40" />{{ $t('Away team') }}<em class="num">{{ h.L ? hcpLabel(h.L) : '0' }}</em></span>
        </div>
        <p v-if="h.L % 0.5" class="desc">{{ $t('A split line: half the stake goes on {a} and half on {b}.', { a: fmt(h.L - 0.25), b: fmt(h.L + 0.25) }) }}</p>
        <template v-for="r in h.rows" :key="r.text + r.score">
          <p class="desc">{{ $t(r.text, { n: r.n, m: r.m }) }}</p>
          <div class="row">
            <span><small>{{ $t('Home') }} {{ h.L ? hcpLabel(-h.L) : '0' }}</small><b :class="RES[r.res].cls">{{ $t(RES[r.res].text) }}</b></span>
            <span><small>{{ $t('Away') }} {{ h.L ? hcpLabel(h.L) : '0' }}</small><b :class="RES[MIRROR[r.res]].cls">{{ $t(RES[MIRROR[r.res]].text) }}</b></span>
            <em class="score num">{{ $t('Result') }} {{ r.score[0] }} - {{ r.score[1] }}</em>
          </div>
        </template>
      </section>
    </template>

    <!-- 大小球 -->
    <section v-else class="card">
      <h3>{{ $t('Over/Under') }}<small>{{ $t('Total goals scored by both teams in 90 minutes (including injury time)') }}</small></h3>
      <div class="vs-row">
        <span class="team"><TeamLogo name="Home" :size="40" />{{ $t('Home team') }}</span>
        <span class="vs">VS</span>
        <span class="team"><TeamLogo name="Away" :size="40" />{{ $t('Away team') }}</span>
      </div>
      <div class="stepper">
        <span>{{ $t('Total goals') }}</span>
        <button :disabled="goals <= 0" @click="goals--">−</button>
        <b class="num">{{ goals }}</b>
        <button :disabled="goals >= 6" @click="goals++">+</button>
      </div>
      <div v-for="r in ouRows" :key="r.L" class="row">
        <span><small>{{ $t('Over') }} {{ fmt(r.L) }}</small><b :class="RES[r.res].cls">{{ $t(RES[r.res].text) }}</b></span>
        <span><small>{{ $t('Under') }} {{ fmt(r.L) }}</small><b :class="RES[MIRROR[r.res]].cls">{{ $t(RES[MIRROR[r.res]].text) }}</b></span>
        <em class="score num">{{ $t('Total goals') }} {{ goals }}</em>
      </div>
    </section>

    <div v-if="!quiz" class="actions">
      <button class="primary" @click="router.push('/?tab=today')">{{ $t("Let's take a bet") }}</button>
      <button class="ghost" @click="practice">{{ $t('Practice bet') }}</button>
    </div>
  </div>
</template>

<style scoped>
.sim {
  min-height: 100vh;
  background: var(--bg);
  padding-bottom: 24px;
}
.hero {
  position: sticky;
  top: 0;
  z-index: 5;
  background: linear-gradient(135deg, #1e3a8a, #2339b8);
  color: #fff;
  border-radius: 0 0 16px 16px;
  padding-bottom: 8px;
}
.top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 48px;
  padding: 0 8px;
  font-size: 16px;
}
.top button {
  color: #fff;
}
.tabs {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
}
.tabs button {
  height: 36px;
  color: rgba(255, 255, 255, 0.75);
  font-size: 15px;
  position: relative;
}
.tabs button.on {
  color: #fff;
  font-weight: 600;
}
.tabs button.on::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 0;
  width: 26px;
  height: 3px;
  margin-left: -13px;
  border-radius: 2px;
  background: #fff;
}
.chips {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding: 8px 12px 2px;
}
.chips button {
  flex: none;
  min-width: 56px;
  height: 28px;
  padding: 0 12px;
  border-radius: 14px;
  color: #fff;
  font-size: 14px;
}
.chips button.on {
  background: #fff;
  color: var(--primary);
  font-weight: 600;
}
.card {
  background: var(--card);
  margin: 10px 10px 0;
  border-radius: 12px;
  padding: 4px 14px 14px;
  scroll-margin-top: 140px;
}
h3 {
  margin: 0 -14px 10px;
  padding: 12px 14px 10px 11px;
  border-left: 3px solid var(--primary);
  border-bottom: 1px solid var(--line);
  font-size: 16px;
}
h3 small {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  font-weight: 400;
  color: var(--text-3);
}
.vs-row {
  display: flex;
  align-items: center;
  justify-content: space-around;
  margin: 6px 0 8px;
}
.team {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  font-weight: 600;
  min-width: 80px;
}
.team em {
  font-style: normal;
  font-weight: 500;
  color: var(--text-2);
}
.vs {
  padding: 2px 10px;
  border-radius: 4px;
  background: var(--bg);
  color: var(--text-3);
}
.desc {
  margin: 16px 0 10px;
  font-size: 13px;
  text-align: center;
  color: var(--text-2);
}
.row {
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 76px;
  align-items: center;
  min-height: 58px;
  padding: 6px 12px;
  margin-top: 8px;
  border-radius: 28px;
  background: var(--bg);
  text-align: center;
}
.row + .row {
  margin-top: 14px;
}
.row.three {
  grid-template-columns: repeat(3, 1fr);
  gap: 0;
  padding-bottom: 26px;
}
.row span {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.row small {
  font-size: 12px;
  color: var(--text-3);
}
.row b {
  font-size: 14px;
  font-weight: 500;
}
.row b.win {
  color: #e53935;
  font-weight: 600;
}
.score {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  width: 66px;
  height: 66px;
  border-radius: 50%;
  background: var(--card);
  box-shadow: 0 0 0 3px var(--bg);
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  font-style: normal;
  font-size: 12px;
  font-weight: 600;
  color: var(--primary);
  line-height: 1.3;
  padding: 0 6px;
}
.row.three .score {
  top: auto;
  bottom: 4px;
  transform: translateX(-50%);
  width: auto;
  height: 20px;
  padding: 0 10px;
  border-radius: 10px;
  box-shadow: none;
}
.stepper {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin: 6px 0 4px;
  font-size: 14px;
}
.stepper button {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--primary-weak);
  color: var(--primary);
  font-size: 18px;
}
.stepper button:disabled {
  opacity: 0.4;
}
.stepper b {
  min-width: 20px;
  text-align: center;
  font-size: 18px;
}
.actions {
  padding: 16px 10px 0;
}
.primary,
.ghost {
  display: block;
  width: 100%;
  height: 44px;
  border-radius: 8px;
  font-size: 15px;
  font-weight: 600;
  margin-top: 12px;
}
.primary {
  background: var(--primary);
  color: #fff;
}
.ghost {
  border: 1px solid var(--primary);
  color: var(--primary);
  background: var(--card);
}
.link {
  display: block;
  margin: 12px auto 0;
  color: var(--text-3);
  font-size: 13px;
}
.q {
  font-size: 14px;
  line-height: 1.6;
  color: var(--text-2);
}
.tag {
  background: var(--primary);
  color: #fff;
  font-size: 11px;
  padding: 1px 4px;
  border-radius: 3px;
  margin-right: 4px;
}
.opt {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 10px;
}
.letter {
  width: 18px;
  font-weight: 600;
}
.letter .ok {
  color: #16a34a;
}
.letter .bad {
  color: #e53935;
}
.pick {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 160px;
  padding: 6px 14px;
  border-radius: 6px;
  background: var(--bg);
  border: 1px solid transparent;
}
.pick small {
  font-size: 12px;
  color: var(--text-3);
}
.pick b {
  font-size: 15px;
  color: var(--text);
}
.pick.on {
  border-color: #e53935;
}
.pick.right {
  border-color: #16a34a;
}
.verdict {
  display: flex;
  gap: 6px;
  align-items: flex-start;
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
  color: var(--text-2);
  font-size: 14px;
}
.verdict.ok {
  color: #e53935;
}
.explain {
  font-size: 13px;
  color: var(--text-3);
  line-height: 1.6;
}
</style>
