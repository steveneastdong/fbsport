import { firstMarkets } from './content.js'

// FB selection types: home / draw / away, over / under, odd / even.
// Align each price by type, never by the order of the upstream array.
export const selectionTypes = {hcp:[1,2], ou:[4,5], '1x2':[1,3,2], ml:[1,2], oe:[7,6]}
const football = new Map([[1000,'hcp'], [1007,'ou'], [1005,'1x2']])

export function footballOrder(type) {
  return selectionTypes[football.get(type)]
}

function marketId(group, sid) {
  if (sid === 1) return football.get(group.type)
  const line = group.lines[0]
  const has = type => line.options.some(o=>o.type === type)
  if (has(4) && has(5)) return 'ou'
  if (has(7) && has(6)) return 'oe'
  if (has(1) && has(2)) {
    if (has(3)) return '1x2'
    return line.label || line.options.some(o=>/^[+-]?\d/.test(o.name)) ? 'hcp' : 'ml'
  }
}

export function toCard(event, statusLabel) {
  const groups = event.sid === 1 ? firstMarkets(event)
    : event.markets.filter(g => g.period === event.sid*1000+1 || g.period === event.sid*1000 || g.period == null)
  const markets = new Map()
  for (const group of groups) {
    const id = marketId(group,event.sid)
    if (!id || markets.has(id)) continue
    const lines = group.lines.map(line => ({
      sels: selectionTypes[id].map(type => {
        const option = line.options.find(o => o.type === type)
        if (!option) return null
        return { ...option, display:option.name }
      }),
    }))
    markets.set(id,{id, name:group.name, lines})
  }
  return {
    ...event, statusLabel, halfScore:event.period === 1002 ? null : event.half, locked:!event.open,
    yellows:event.yellows?.some(Boolean) ? event.yellows : null,
    reds:event.reds?.some(Boolean) ? event.reds : null,
    cards:!event.yellows && event.cards?.some(Boolean) ? event.cards : null,
    markets:[...markets.values()], marketCount:event.marketCount ?? event.markets.length,
  }
}

export function toScoreGrid(group) {
  if (group.type !== 1188 && !group.tags.includes('cs')) return null
  const sels = group.lines.flatMap(line => line.options.map(o => ({
    ...o, name:o.name.replace(/^(\d+)\s*[:-]\s*(\d+)$/, '$1-$2'),
  })))
  if (!sels.some(s => /^\d+-\d+$/.test(s.name))) return null
  return {lines:[{sels}]}
}
