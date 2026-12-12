import { t } from '../i18n'

// 欧洲盘赔率 → 其他盘口格式
export const ODDS_FORMATS = [
  { value: 'eu', label: 'Decimal' },
  { value: 'hk', label: 'Hong Kong' },
  { value: 'my', label: 'Malay' },
  { value: 'id', label: 'Indonesian' },
  { value: 'us', label: 'American' },
]

export function formatOdds(eu, fmt = 'eu') {
  if (eu == null) return '-'
  const hk = eu - 1
  switch (fmt) {
    case 'hk':
      return hk.toFixed(2)
    case 'my':
      return (hk <= 1 ? hk : -1 / hk).toFixed(2)
    case 'id':
      return (hk >= 1 ? hk : -1 / hk).toFixed(2)
    case 'us':
      return eu >= 2 ? '+' + Math.round(hk * 100) : String(Math.round(-100 / hk))
    default:
      return eu.toFixed(2)
  }
}

export function formatMoney(n) {
  const [i, d] = Number(n).toFixed(2).split('.')
  return { int: Number(i).toLocaleString('en-US'), dec: d }
}

export function formatTime(ts, withDate = true) {
  const d = new Date(ts)
  const p = (n) => String(n).padStart(2, '0')
  const t = `${p(d.getHours())}:${p(d.getMinutes())}`
  return withDate ? `${p(d.getMonth() + 1)}/${p(d.getDate())} ${t}` : t
}

export function formatDateTime(ts) {
  const d = new Date(ts)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

export function formatClock(sec) {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

// 剩余时间：1小时05分 / 12:05
export function formatLeft(ms) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (h) return t('{h}h {m}m', { h, m: String(m).padStart(2, '0') })
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

// 冠军盘当前热门（赔率最低）
export const outrightFav = (m) => m.markets[0].lines[0].sels.reduce((a, b) => (b.odds < a.odds ? b : a))
