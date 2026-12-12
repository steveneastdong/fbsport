export const leagueKey = m => `${m.sportId}:${m.league}`

export function leagueGroups(matches, sports) {
  const groups = new Map()
  for (const m of matches) {
    if (!groups.has(m.sportId)) groups.set(m.sportId, new Map())
    const group = groups.get(m.sportId)
    const key = leagueKey(m)
    if (!group.has(key)) group.set(key, { key, name: m.league, color: m.leagueColor, count: 0 })
    group.get(key).count++
  }
  return sports.filter(s => groups.has(s.id)).map(s => ({ ...s, leagues: [...groups.get(s.id).values()] }))
}

export function dayCounts(matches, key) {
  const counts = new Map()
  for (const m of matches) {
    const day = key(m.startTime)
    counts.set(day, (counts.get(day) || 0) + 1)
  }
  return [...counts].sort(([a], [b]) => a.localeCompare(b))
}
