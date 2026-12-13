// Browser side of a room: one WebSocket to our own server, with automatic reconnects
// (phones drop connections whenever the screen locks or you switch apps).

const SAVED = 'tahi.room'
const PING_EVERY = 8000
const PING_TIMEOUT = 6000

function socketUrl() {
  const u = new URL('/ws', window.location.href)
  u.protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return u.href
}

export function savedRoom() {
  try {
    const v = JSON.parse(sessionStorage.getItem(SAVED) || 'null')
    return v && v.code && v.token && v.role ? v : null
  } catch {
    return null
  }
}

function forgetRoom() {
  try {
    sessionStorage.removeItem(SAVED)
    sessionStorage.removeItem('tahi.host-state')
  } catch {
    /* ignore */
  }
}

export class Room {
  /** Start a new room; you'll be the host. */
  static create() {
    const r = new Room()
    r.connect({ t: 'create' })
    return r
  }

  /** Join someone's room by code. */
  static join(code) {
    const r = new Room()
    r.connect({ t: 'join', code: String(code).toUpperCase().trim() })
    return r
  }

  /** Pick up a room this tab was already in (after a reload). */
  static resume(saved) {
    const r = new Room()
    Object.assign(r, { code: saved.code, role: saved.role, token: saved.token })
    r.connect({ t: 'resume', code: saved.code, role: saved.role, token: saved.token })
    return r
  }

  constructor() {
    this.listeners = new Map()
    this.ws = null
    this.status = 'connecting' // connecting | open | reconnecting | error | closed
    this.code = null
    this.role = null
    this.token = null
    this.peer = false
    this.error = null
    this.attempt = 0
    this.finished = false
    this.lastPong = 0
    this.onVisible = () => {
      if (document.visibilityState === 'visible' && !this.finished) this.checkAlive(true)
    }
    document.addEventListener('visibilitychange', this.onVisible)
    window.addEventListener('online', this.onVisible)
    this.pinger = setInterval(() => this.checkAlive(false), PING_EVERY)
  }

  on(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set())
    this.listeners.get(type).add(fn)
    return () => this.listeners.get(type)?.delete(fn)
  }

  emit(type, ...args) {
    for (const fn of this.listeners.get(type) ?? []) fn(...args)
  }

  setStatus(status) {
    if (this.status === status) return
    this.status = status
    this.emit('status', status)
  }

  connect(first) {
    if (this.finished) return
    this.setStatus(this.token ? 'reconnecting' : 'connecting')
    let ws
    try {
      ws = new WebSocket(socketUrl())
    } catch {
      this.retry()
      return
    }
    this.ws = ws
    ws.onopen = () => {
      this.lastPong = Date.now()
      ws.send(JSON.stringify(first))
    }
    ws.onmessage = (ev) => {
      if (this.ws !== ws) return
      let m
      try {
        m = JSON.parse(ev.data)
      } catch {
        return
      }
      this.lastPong = Date.now()
      this.receive(m)
    }
    ws.onclose = () => {
      if (this.ws !== ws) return
      this.ws = null
      if (!this.finished) this.retry()
    }
    ws.onerror = () => {}
  }

  receive(m) {
    switch (m.t) {
      case 'joined':
        this.code = m.code
        this.role = m.role
        this.token = m.token
        this.attempt = 0
        try {
          sessionStorage.setItem(SAVED, JSON.stringify({ code: m.code, role: m.role, token: m.token }))
        } catch {
          /* ignore */
        }
        this.setStatus('open')
        this.emit('joined', m)
        this.setPeer(m.peer)
        break
      case 'peer':
        this.setPeer(m.present, m.left)
        break
      case 'msg':
        this.emit('msg', m.d)
        break
      case 'error':
        this.fail(m.reason)
        break
      case 'closed':
        this.fail(m.reason, 'closed')
        break
    }
  }

  setPeer(present, left = false) {
    this.peer = present
    this.emit('peer', present, left)
  }

  fail(reason, status = 'error') {
    this.finished = true
    this.error = reason
    forgetRoom()
    this.cleanup()
    this.setStatus(status)
    this.emit('error', reason)
  }

  retry() {
    if (this.finished) return
    if (!this.token) {
      // Never got in: the server is unreachable.
      this.fail('offline')
      return
    }
    this.attempt += 1
    this.setStatus('reconnecting')
    const delay = Math.min(5000, 300 * 2 ** Math.min(this.attempt, 4))
    clearTimeout(this.timer)
    this.timer = setTimeout(
      () => this.connect({ t: 'resume', code: this.code, role: this.role, token: this.token }),
      delay,
    )
  }

  /** Phones keep zombie sockets after sleeping. Ping, and reconnect if nothing comes back. */
  checkAlive(immediate) {
    if (this.finished) return
    const ws = this.ws
    if (!ws) {
      if (immediate && this.token) {
        clearTimeout(this.timer)
        this.connect({ t: 'resume', code: this.code, role: this.role, token: this.token })
      }
      return
    }
    if (ws.readyState !== 1) return
    if (Date.now() - this.lastPong > PING_EVERY + PING_TIMEOUT) {
      this.ws = null
      try {
        ws.close()
      } catch {
        /* ignore */
      }
      this.retry()
      return
    }
    try {
      ws.send('{"t":"ping"}')
    } catch {
      /* ignore */
    }
  }

  /** Send something to the other player (dropped while disconnected). */
  send(data) {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ t: 'relay', d: data }))
  }

  get inviteUrl() {
    const u = new URL(window.location.href)
    u.search = ''
    u.hash = ''
    u.searchParams.set('join', this.code)
    return u.href
  }

  /** Leave for good (closes the room if you're the host). */
  leave() {
    if (this.ws?.readyState === 1) {
      try {
        this.ws.send('{"t":"leave"}')
      } catch {
        /* ignore */
      }
    }
    this.finished = true
    forgetRoom()
    this.cleanup()
    this.setStatus('closed')
  }

  cleanup() {
    clearTimeout(this.timer)
    clearInterval(this.pinger)
    document.removeEventListener('visibilitychange', this.onVisible)
    window.removeEventListener('online', this.onVisible)
    const ws = this.ws
    this.ws = null
    if (ws) {
      try {
        ws.close()
      } catch {
        /* ignore */
      }
    }
  }
}
