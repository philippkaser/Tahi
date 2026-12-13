// Tiny room server: two people share a 4-letter code, and messages are relayed between them.
// The host's browser runs the game; this server only matches players up and passes notes.
// Nothing is stored: rooms live in memory and vanish when everyone has gone.
import { WebSocketServer } from 'ws'
import { randomBytes, randomInt } from 'node:crypto'

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // no I/L/O/0/1 — easy to read out loud
const CODE_LENGTH = 4
const MAX_ROOMS = 5000
const MAX_MESSAGE_BYTES = 32 * 1024
const MAX_MESSAGES_PER_SECOND = 240
const EMPTY_ROOM_TTL = 30 * 60 * 1000 // nobody connected
const HOST_AWAY_TTL = 15 * 60 * 1000 // host gone (e.g. phone locked) before the room closes

const other = (role) => (role === 'host' ? 'guest' : 'host')
const token = () => randomBytes(18).toString('base64url')

export function attachRooms(httpServer, { path = '/ws' } = {}) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE_BYTES })
  const rooms = new Map()

  const onUpgrade = (req, socket, head) => {
    let pathname
    try {
      pathname = new URL(req.url, 'http://localhost').pathname
    } catch {
      return
    }
    if (pathname !== path) return // leave other upgrades (e.g. Vite's hot reload) alone
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req))
  }
  httpServer.on('upgrade', onUpgrade)

  wss.on('connection', (ws) => {
    ws.isAlive = true
    ws.room = null
    ws.role = null
    ws.budget = { second: 0, count: 0 }
    ws.on('pong', () => (ws.isAlive = true))
    ws.on('message', (raw, isBinary) => {
      if (isBinary || overBudget(ws)) return
      let msg
      try {
        msg = JSON.parse(raw.toString())
      } catch {
        return
      }
      if (msg && typeof msg === 'object') handle(ws, msg)
    })
    ws.on('close', () => drop(ws))
    ws.on('error', () => {})
  })

  function overBudget(ws) {
    const second = Math.floor(Date.now() / 1000)
    if (ws.budget.second !== second) ws.budget = { second, count: 0 }
    return ++ws.budget.count > MAX_MESSAGES_PER_SECOND
  }

  function send(ws, obj) {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj))
  }

  function newCode() {
    for (let tries = 0; tries < 100; tries++) {
      let code = ''
      for (let i = 0; i < CODE_LENGTH; i++) code += ALPHABET[randomInt(ALPHABET.length)]
      if (!rooms.has(code)) return code
    }
    return null
  }

  function seat(ws, room, role) {
    const previous = room.sockets[role]
    if (previous && previous !== ws) {
      previous.room = null
      try {
        previous.close(4000, 'replaced')
      } catch {
        /* already closed */
      }
    }
    room.sockets[role] = ws
    room.touched = Date.now()
    if (role === 'host') room.hostAwaySince = null
    ws.room = room
    ws.role = role
  }

  function welcome(ws, room, extra = {}) {
    const peer = room.sockets[other(ws.role)]
    send(ws, { t: 'joined', code: room.code, role: ws.role, token: room.tokens[ws.role], peer: !!peer, ...extra })
    send(peer, { t: 'peer', present: true })
  }

  function closeRoom(room, reason) {
    for (const role of ['host', 'guest']) {
      const ws = room.sockets[role]
      if (!ws) continue
      send(ws, { t: 'closed', reason })
      ws.room = null
    }
    rooms.delete(room.code)
  }

  function handle(ws, msg) {
    switch (msg.t) {
      case 'create': {
        if (ws.room) return
        if (rooms.size >= MAX_ROOMS) return send(ws, { t: 'error', reason: 'busy' })
        const code = newCode()
        if (!code) return send(ws, { t: 'error', reason: 'busy' })
        const room = {
          code,
          sockets: { host: null, guest: null },
          tokens: { host: token(), guest: null },
          touched: Date.now(),
          hostAwaySince: null,
        }
        rooms.set(code, room)
        seat(ws, room, 'host')
        welcome(ws, room)
        return
      }
      case 'join': {
        if (ws.room) return
        const room = rooms.get(String(msg.code ?? '').toUpperCase().trim())
        if (!room) return send(ws, { t: 'error', reason: 'no-room' })
        if (room.sockets.guest) return send(ws, { t: 'error', reason: 'room-full' })
        room.tokens.guest = token() // a fresh guest takes the empty seat
        seat(ws, room, 'guest')
        welcome(ws, room)
        return
      }
      case 'resume': {
        const room = rooms.get(String(msg.code ?? '').toUpperCase())
        const role = msg.role === 'host' ? 'host' : 'guest'
        if (!room || !room.tokens[role] || room.tokens[role] !== msg.token) {
          return send(ws, { t: 'error', reason: 'no-room' })
        }
        if (ws.room && ws.room !== room) drop(ws)
        seat(ws, room, role)
        welcome(ws, room, { resumed: true })
        return
      }
      case 'relay': {
        const room = ws.room
        if (!room) return
        room.touched = Date.now()
        const peer = room.sockets[other(ws.role)]
        if (peer && peer.readyState === 1) peer.send(JSON.stringify({ t: 'msg', d: msg.d }))
        return
      }
      case 'leave': {
        const room = ws.room
        if (!room) return
        const role = ws.role
        drop(ws, true)
        if (role === 'host') closeRoom(room, 'host-left')
        else room.tokens.guest = null
        return
      }
      case 'ping':
        return send(ws, { t: 'pong' })
    }
  }

  function drop(ws, left = false) {
    const room = ws.room
    if (!room) return
    if (room.sockets[ws.role] === ws) room.sockets[ws.role] = null
    if (ws.role === 'host') room.hostAwaySince = Date.now()
    room.touched = Date.now()
    send(room.sockets[other(ws.role)], { t: 'peer', present: false, left })
    ws.room = null
  }

  const sweep = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) {
        ws.terminate()
        continue
      }
      ws.isAlive = false
      ws.ping()
    }
    const now = Date.now()
    for (const room of rooms.values()) {
      const empty = !room.sockets.host && !room.sockets.guest
      if (empty && now - room.touched > EMPTY_ROOM_TTL) rooms.delete(room.code)
      else if (room.hostAwaySince && now - room.hostAwaySince > HOST_AWAY_TTL) closeRoom(room, 'host-left')
    }
  }, 20_000)
  sweep.unref?.()

  return {
    rooms,
    close() {
      clearInterval(sweep)
      httpServer.off('upgrade', onUpgrade)
      wss.close()
    },
  }
}
