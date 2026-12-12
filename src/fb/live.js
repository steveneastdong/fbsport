import { streamPath } from './routes.js'

export function mergeFrame(previous, frame) {
  const byId = new Map(previous.map(m => [m.id,m]))
  const changed = new Map(frame.changes.map(m => [m.id,m]))
  const rows = frame.order.map(id => changed.get(id) || byId.get(id))
  if (rows.some(m => !m) || new Set(frame.order).size !== rows.length) throw Error('Incomplete feed')
  const notices = { added:0, removed:0, suspended:0, reopened:0, scored:0 }
  function transitions(a,b) {
    if (a && !b) notices.suspended++
    if (!a && b) notices.reopened++
  }
  for (const event of rows) {
    const old = byId.get(event.id)
    if (!old) notices.added++
    else if (old !== event) {
      if (old.score && event.score && String(old.score) !== String(event.score)) notices.scored++
      if (old.open !== event.open) transitions(old.open,event.open)
      else if (event.open) {
        const lines = new Map(old.markets.flatMap(g => g.lines.map(l => [l.id,l.open])))
        for (const group of event.markets) for (const line of group.lines) {
          if (lines.has(line.id)) transitions(lines.get(line.id),line.open)
        }
      }
    }
    byId.delete(event.id)
  }
  notices.removed = byId.size
  return {rows,notices}
}

export function subscribe(params,pages,signal,onFrame,onDisconnect) {
  const url = new URL(streamPath,location.href)
  url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
  const ws = new WebSocket(url)
  let watchdog
  let finished = false
  function finish(auth = false) {
    if (finished) return
    finished = true
    clearTimeout(watchdog)
    ws.close()
    if (!signal.aborted) onDisconnect(auth)
  }
  function reset() {
    clearTimeout(watchdog)
    watchdog = setTimeout(finish, 14000 + pages * 3000)
  }
  signal.addEventListener('abort', () => finish(), {once:true})
  reset()
  ws.onopen = () => ws.send(JSON.stringify({params,pages}))
  ws.onmessage = e => {
    if (finished || signal.aborted) return
    try {
      onFrame(JSON.parse(e.data))
      reset()
    } catch { finish() }
  }
  ws.onclose = e => finish(e.code === 4001)
}
