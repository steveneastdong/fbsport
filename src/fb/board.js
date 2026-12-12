import { sportIds } from './events.js'

const names = {
  21:'Bowls', 80:'Chess', 167:'Street Fighter', 168:'PUBG', 181:'Call of Duty', 182:'Rainbow Six',
  183:'CrossFire', 184:'Halo', 185:'Deadlock', 186:'Escape from Tarkov', 188:'StarCraft',
  189:'StarCraft II', 190:'Warcraft III', 191:'Age of Empires', 194:'Fortnite', 195:'Hearthstone',
  197:'Tekken', 198:'World of Tanks', 199:'World of Warcraft', 201:'Marvel Rivals',
  1001:'Virtual Soccer', 1020:'Virtual Horse Racing', 1021:'Virtual Greyhounds',
  1022:'Virtual Speedway', 1023:'Virtual Motorbike',
}

export function sportsFor(catalog, merchant, type) {
  const entries = catalog.filter(s => sportIds[s.id]).map(s => ({ ...s, sid: sportIds[s.id] }))
  const ids = type === '7' ? merchant?.outrights ?? merchant?.sports : merchant?.sports
  if (!ids) return entries
  const byId = new Map(entries.map(s => [s.sid, s]))
  return [...new Set(ids)].map(sid => byId.get(sid) ?? {
    sid, id: 'fb-' + sid, name: names[sid] || '#' + sid, icon: sid >= 164 && sid <= 201 ? 'esport' : 'all',
  })
}

// Group the filtered, deduplicated pages together, preserving FB's league priority.
export function groupEventsByLeague(events) {
  const groups = new Map()
  for (const event of events) {
    const key = event.sid + ':' + (event.leagueId ?? 'name:' + event.league)
    if (!groups.has(key)) {
      groups.set(key, { key, name: event.league, logo: event.leagueLogo, events: [] })
    }
    groups.get(key).events.push(event)
  }
  return [...groups.values()]
}

export function groupLeagues(leagues, sports) {
  const groups = new Map()
  for (const l of leagues) {
    if (!groups.has(l.sid)) {
      const sport = sports.find(s => s.sid === l.sid)
      groups.set(l.sid, {id:l.sid, name:sport?.name || '#' + l.sid, leagues:[]})
    }
    groups.get(l.sid).leagues.push({key:l.id, name:l.name, count:l.count, color:'var(--primary)'})
  }
  return [...groups.values()]
}

const clocks = new Map()
export function merchantClock(zone) {
  if (clocks.has(zone)) return clocks.get(zone)
  let format
  try {
    format = new Intl.DateTimeFormat('en-GB', {
      timeZone: zone || 'Etc/GMT+4', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit',
      hourCycle:'h23', timeZoneName:'shortOffset',
    })
  } catch {
    if (zone) return merchantClock(null)
    throw new Error('Unsupported time format')
  }
  const clock = time => {
    const parts = Object.fromEntries(format.formatToParts(time).map(p => [p.type,p.value]))
    return { date: parts.month + '-' + parts.day, time: parts.hour + ':' + parts.minute,
      zone: parts.timeZoneName.replace('GMT','UTC') }
  }
  clocks.set(zone, clock)
  return clock
}
