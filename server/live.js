import { WebSocketServer, WebSocket } from 'ws'
import { localClient } from './fb.js'
import { streamPath } from '../src/fb/routes.js'
import { normalizeEvent } from '../src/fb/events.js'

// One subscription per socket. The gateway merges identical requests between clients.
export async function snapshot(read, params, pages, closed) {
  const rows = new Map()
  let page = 0
  let result
  do {
    result = await read({...params, page: ++page})
    if (closed()) return
    for (const record of result.records) {
      const event = normalizeEvent(record, params.kind)
      if (event) rows.set(event.id,event)
    }
  } while (page < pages && result.more)
  return {rows,page,total:result.total,more:result.more}
}

export function mountLive(server, read, client = localClient) {
  if (!server || !read) return
  const hub = new WebSocketServer({noServer:true,maxPayload:65536})
  function upgrade(req, socket, head) {
    if (req.url !== streamPath) return
    if (!req.headers.origin || !client(req.headers) || hub.clients.size >= 16) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
      return
    }
    hub.handleUpgrade(req,socket,head,ws => hub.emit('connection',ws,req.headers))
  }
  server.on('upgrade',upgrade)
  server.once('close', () => {
    server.off('upgrade',upgrade)
    for (const ws of hub.clients) ws.terminate()
    hub.close()
  })
  hub.on('connection', (ws, headers) => {
    let timer = setTimeout(() => ws.terminate(),5000)
    const closed = () => ws.readyState !== WebSocket.OPEN
    ws.on('close', () => clearTimeout(timer))
    ws.on('error', () => ws.terminate())
    ws.once('message', raw => {
      clearTimeout(timer)
      let sub
      try { sub = JSON.parse(raw.toString()) } catch { ws.close(1008); return }
      if (!sub?.params || !Number.isInteger(sub.pages) || sub.pages < 1 || sub.pages > 6) {
        ws.close(1008)
        return
      }
      let previous = new Map()
      async function tick() {
        if (closed()) return
        if (!client(headers)) return ws.close(1008)
        if (ws.bufferedAmount > 2000000) return ws.terminate()
        try {
          const feed = await snapshot(read, sub.params, sub.pages, closed)
          if (!feed || closed()) return
          const next = new Map()
          const changes = []
          for (const [id,event] of feed.rows) {
            const value = JSON.stringify(event)
            if (previous.get(id) !== value) changes.push(event)
            next.set(id,value)
          }
          previous = next
          ws.send(JSON.stringify({order:[...next.keys()],changes,page:feed.page,more:feed.more,total:feed.total}))
          timer = setTimeout(tick, Math.max(4000,2500*feed.page))
        } catch (err) {
          if (!closed()) ws.close(err.status === 401 ? 4001 : 1011)
        }
      }
      tick()
    })
  })
  return hub
}
