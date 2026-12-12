// 轻量多语言：以英文原文作为 key。
// t('In-Play') → 当前语言的译文；找不到时：
//   1) 把文本中的数字替换为 {0}{1}… 再查模板（'Game 2' → 'Game {0}' → '第{0}局'）
//   2) 再把已知的队名 / 联赛名替换为当前语言（'Arsenal vs Chelsea' → '阿森纳 vs 切尔西'）
// 带参数：t('{n} bets placed', { n: 3 })，参数值本身也会被翻译（如队名）。
import { reactive } from 'vue'
import { traditional } from './traditional'

export const LOCALES = [
  { value: 'en', label: 'English', html: 'en' },
  { value: 'zh', label: '简体中文', html: 'zh-CN' },
  { value: 'zh-Hant', label: '繁體中文', html: 'zh-Hant' },
  { value: 'vi', label: 'Tiếng Việt', html: 'vi' },
]

export function detectLocale() {
  const l = (navigator.language || 'en').toLowerCase()
  if (/^zh-(hant|tw|mo|hk)/.test(l)) return 'zh-Hant'
  if (l.startsWith('zh')) return 'zh'
  if (l.startsWith('vi')) return 'vi'
  return 'en'
}

export const i18n = reactive({ locale: 'en' })

// 每个语言目录下的词典分片：export default { 'English': '译文' }，names.js 为队名 / 联赛名
const merge = (mods) => Object.assign({}, ...Object.values(mods).map((m) => m.default || {}))
// en/*.js：英文显示用词覆盖（key 仍为内部英文原文，保证已存注单不受影响）
const DICT = {
  en: merge(import.meta.glob('./en/*.js', { eager: true })),
  zh: merge(import.meta.glob(['./zh/*.js', '!./zh/names.js'], { eager: true })),
  vi: merge(import.meta.glob(['./vi/*.js', '!./vi/names.js'], { eager: true })),
}
const NAMES = {
  zh: merge(import.meta.glob('./zh/names.js', { eager: true })),
  vi: merge(import.meta.glob('./vi/names.js', { eager: true })),
}
DICT['zh-Hant'] = traditional(DICT.zh)
NAMES['zh-Hant'] = traditional(NAMES.zh)
const NAME_RE = {}
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
function nameRe(L) {
  if (!(L in NAME_RE)) {
    const keys = Object.keys(NAMES[L] || {}).sort((a, b) => b.length - a.length)
    // 英文名按整词匹配，避免 'Inter' 误伤 'Interest'
    NAME_RE[L] = keys.length ? new RegExp(`(?<![A-Za-z])(?:${keys.map(esc).join('|')})(?![A-Za-z])`, 'g') : null
  }
  return NAME_RE[L]
}

const NUM = /[+-]?\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?/g

function lookup(s, L) {
  const d = DICT[L]
  if (d[s] != null) return d[s]
  const nums = []
  const key = s.replace(NUM, (m) => `{${nums.push(m) - 1}}`)
  if (nums.length && d[key] != null) return d[key].replace(/\{(\d+)\}/g, (_, i) => nums[i])
  const re = L !== 'en' && nameRe(L)
  return re ? s.replace(re, (m) => NAMES[L][m]) : s
}

export function t(s, params) {
  if (s == null || s === '') return ''
  s = String(s)
  const L = i18n.locale
  let out = DICT[L] ? lookup(s, L) : s
  // 开发模式下记录未翻译的文本，便于补词典
  if (import.meta.env.DEV && L !== 'en' && out === s && /[A-Za-z]{2}/.test(s)) (window.__i18nMiss ||= new Set()).add(s)
  if (params) out = out.replace(/\{(\w+)\}/g, (m, k) => (k in params ? t(String(params[k])) : m))
  return out
}

// 按语言挑选整块内容：pick({ en: ..., zh: ..., vi: ... })
export const pick = (byLocale) => byLocale[i18n.locale] ??
  (i18n.locale === 'zh-Hant' && byLocale.zh ? traditional(byLocale.zh) : byLocale.en)

// 搜索归一化：小写、去掉越南文声调 / 重音（đ→d），空格合并
export const fold = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()

// 关键词是否命中任一名称（英文原文或当前语言译名）
export function matchText(keyword, ...names) {
  const k = fold(keyword)
  if (!k) return true
  return names.some((n) => n && (fold(n).includes(k) || fold(t(n)).includes(k)))
}

// 通用渲染：字符串 → t()；{ key, params } → t(key, params)；{ en, zh, vi } → 当前语言
export function tr(x) {
  if (x == null) return ''
  if (typeof x === 'string') return t(x)
  if (x.key) return t(x.key, x.params)
  if ('en' in x) return pick(x)
  return String(x)
}

export default {
  install(app) {
    app.config.globalProperties.$t = t
    app.config.globalProperties.$tr = tr
  },
}
