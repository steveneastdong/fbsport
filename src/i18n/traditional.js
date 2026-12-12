import pairs from './characters.js'

const chars = new Map(pairs.match(/../gu).map(([a,b]) => [a,b]))
const cache = new WeakMap()

// Preserve context-sensitive characters in common sports and UI terms.
const phrases = {
  '游戏': '遊戲', '后台': '後台', '以后': '以後', '后卫': '後衛', '最后': '最後', '皇后': '皇后',
  '发球': '發球', '发生': '發生', '发布': '發佈', '重复': '重複', '复制': '複製',
  '复式': '複式', '恢复': '恢復', '分钟': '分鐘', '周': '週', '关注': '關注',
  '注单': '注單', '投注': '投注', '系数': '係數', '系统': '系統', '里面': '裡面',
  '球队': '球隊', '赛程': '賽程', '默认': '預設', '视频': '影片', '网络': '網路',
}
const pattern = new RegExp(Object.keys(phrases).join('|') + '|[一-鿿]', 'gu')

export function traditional(value) {
  if (typeof value === 'string') return value.replace(pattern, part => phrases[part] ?? chars.get(part) ?? part)
  if (!value || typeof value !== 'object') return value
  if (!cache.has(value)) {
    cache.set(value, Array.isArray(value) ? value.map(traditional)
      : Object.fromEntries(Object.entries(value).map(([k,v]) => [k,traditional(v)])))
  }
  return cache.get(value)
}
