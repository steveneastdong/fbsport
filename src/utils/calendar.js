// Local calendar days, including daylight-saving transitions.
export function dayStart(value, offset = 0) {
  const d = new Date(value)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset).getTime()
}

export function dateKey(value) {
  const d = new Date(value)
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-')
}

export function recordMatches(record, tab, period, active, now) {
  if (tab === 'pending') return record.status === 'confirmed'
  if (tab === 'reserve') return active ? record.status === 'reserved' : record.status.startsWith('reserve_')
  if (record.status !== 'settled') return false
  const at = record.settledAt ?? record.createdAt
  const yesterday = period === -1
  return at >= dayStart(now, yesterday ? -1 : 1 - period) && at < dayStart(now, yesterday ? 0 : 1)
}
