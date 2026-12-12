import { marketTags } from './routes.js'
import { toScoreGrid, selectionTypes, footballOrder } from './card.js'

// A group can be in several tabs. Use the same deep links as the demo view.
const keys = { p:'hot', h:'hcpou', s:'goals', f:'half', c:'corners', b:'cards', o:'other' }
const priority = ['p','h','cs','s','f','c','b']
const labels = { ...marketTags, pa:'Players', te:'Teams', vset:'Sets', m0:'Match' }
const tagOrder = [...new Set([...priority, ...Object.keys(labels)])]

export function tagLabel(tag, sid) {
  if (tag !== 'h') return labels[tag]
  if (sid === 3 || sid === 13) return 'Point Handicap & O/U'
  if (sid === 5) return 'Game Handicap & O/U'
  return 'Handicap & O/U'
}

export function detailTabs(event, h5) {
  const tabs = [{ key:'all', label:'All' }]
  if (event.outright) return tabs
  const available = new Set(event.markets.flatMap(g => g.tags))
  if (h5) for (const tag of event.tags) if (Object.hasOwn(marketTags,tag)) available.add(tag)
  for (const tag of tagOrder) {
    if (available.has(tag)) tabs.push({ key:keys[tag] || tag, tag, label:tagLabel(tag,event.sid) })
  }
  for (const tag of [...available].filter(tag => typeof tag === 'string' && /^m[1-9]$/.test(tag)).sort()) {
    tabs.push({ key:tag, tag, label:'Map ' + tag.slice(1) })
  }
  if (h5) tabs.push({ key:'tips', label:'Market tips' })
  return tabs
}

// Compare the entire set of selection types. Single "yes" options can be
// players or outright teams, and must keep their own names.
const orders = [selectionTypes['1x2'], [1,16,2], selectionTypes.hcp, selectionTypes.ou, selectionTypes.oe, [8,9]]
function selectionOrder(group) {
  const types = new Set(group.lines.flatMap(line => line.options.map(o => o.type)))
  if (group.lines.some(line => new Set(line.options.map(o => o.type)).size !== line.options.length)) return
  // Preserve empty cells when even the main line is missing an option.
  const fixed = footballOrder(group.type)
  if (fixed && [...types].every(type => fixed.includes(type))) return fixed
  return orders.find(row => row.length === types.size && row.every(type => types.has(type)))
}

export function detailMarket(event, group, dictionary) {
  const id = String(group.id)
  const name = group.name || dictionary?.markets?.[group.type] || '#' + group.type
  const score = toScoreGrid(group)
  if (score) return { id, name, group:'cs', ...score }

  const order = selectionOrder(group)
  const titles = { 1:event.home, 2:event.away, 3:'Draw', 4:'Over', 5:'Under', 6:'Even', 7:'Odd', 8:'Yes', 9:'No', 16:'No Goal' }
  const headings = order ? order.map(type => titles[type]) : []
  const lines = group.lines.map(line => {
    const options = order ? order.map(type => line.options.find(o => o.type === type)
      || { id:line.id + ':' + type, name:'', odds:null }) : line.options
    const sels = options.map(o => {
      // Keep signed and split handicaps from FB, without repeating the raw
      // decimal line next to the already formatted option.
      const display = order && !line.label && !/\d/.test(o.name) ? '' : o.name
      return { ...o, display }
    })
    const caption = line.label && !line.options.some(o => /\d/.test(o.name)) ? line.label : ''
    return { id:line.id, caption, sels }
  })
  const count = Math.max(...lines.map(l => l.sels.length))
  const cols = count > 3 && count % 2 === 0 ? 2 : Math.min(count,3)
  return { id, name, lines, cols, headings, compact:cols === 3 && !order }
}

export function leagueMatches(event, rows) {
  if (!event || event.outright) return []
  const same = rows.filter(m => m.id !== event.id && !m.outright && m.status !== 'finished'
    && m.sid === event.sid && (event.leagueId != null ? m.leagueId === event.leagueId
      : m.leagueId == null && m.league === event.league))
  return [...same,event].sort((a,b) => a.startTime - b.startTime)
}
