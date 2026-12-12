function fmtLine(v) {
  // 0.25 盘拆成 0/0.5 形式
  const abs = Math.abs(v)
  const frac = abs % 1
  if (Math.abs(frac - 0.25) < 0.001 || Math.abs(frac - 0.75) < 0.001) {
    const lo = abs - 0.25
    const hi = abs + 0.25
    return `${lo}/${hi}`
  }
  return `${abs}`
}

export function hcpLabel(v) {
  if (v === 0) return '0'
  return (v < 0 ? '-' : '+') + fmtLine(v)
}
export function ouLabel(v) {
  return fmtLine(v)
}

export function selectionLabel(match, market, line, s) {
  const team = s.name === 'home' ? match.home : s.name === 'away' ? match.away : null
  if (market.id === 'threeWay') return `${team || 'Draw'} ${hcpLabel(s.name === 'away' ? -s.line : s.line)}`
  if (market.id === 'winBoth') return s.name.split('/').map(v => v[0].toUpperCase() + v.slice(1)).join(' & ')
  if (market.group === 'hcp') return `${team} ${hcpLabel(s.line)}`
  if (market.group === 'ou') return `${s.name === 'over' ? 'Over' : 'Under'} ${ouLabel(s.line)}`
  if (s.name === 'draw') return 'Draw'
  if (team) return team
  const map = { odd: 'Odd', even: 'Even', yes: 'Yes', no: 'No', none: 'No Goal', '1X': 'Home or Draw', 12: 'Home or Away', X2: 'Draw or Away' }
  if (/^(home|draw|away)\/(home|draw|away)$/.test(s.name)) return s.name.replace(/\b\w/g, (c) => c.toUpperCase()) // 半全场：Home/Draw
  if (market.id === 'tg') return `${s.name} Goals`
  return map[s.name] || s.name
}
