// Pure game simulation: no DOM, no React, no visuals. One round of sumo in a shrinking ring.
// World units: the ring starts with a radius of 300, centred on (0, 0). +y is "down".
// Visual effects are produced elsewhere (fx.js) from the events this emits, so a second
// phone can reproduce them from the same event stream.
import { POWERUPS, POWERUP_KINDS } from './powerups.js'

export const ARENA_R = 300
export const MIN_ARENA_R = 36
export const PLAYER_R = 26
export const POWERUP_R = 18
export const DASH_COOLDOWN = 1.3
export const FALL_TIME = 0.7

const ACCEL = 1000
const DAMPING = 2.3
const DASH_IMPULSE = 470
const DASH_TIME = 0.22
const SHRINK_DELAY = 10
const SHRINK_RATE = 7
const COUNTDOWN = 3
const RESTITUTION = 0.95

const NO_INPUT = { x: 0, y: 0, dash: false }
const EFFECTS = ['rush', 'heavy', 'shield', 'tipsy', 'cuffs']
const rand = (a, b) => a + Math.random() * (b - a)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const pick = (list) => list[Math.floor(Math.random() * list.length)]

function makePlayer(id, x, y) {
  const d = Math.hypot(x, y) || 1
  return {
    id,
    x,
    y,
    vx: 0,
    vy: 0,
    r: PLAYER_R,
    fx: -x / d, // facing: starts looking at the centre (and the other player)
    fy: -y / d,
    dashCd: 0.5,
    dashT: 0,
    falling: 0, // > 0 while falling off the edge
    fellAt: 0,
    out: false,
    hitFlash: 0,
    blush: 0,
    effects: Object.fromEntries(EFFECTS.map((k) => [k, 0])),
  }
}

/** Player 1 (id 0) starts at the bottom (portrait) or on the left (landscape). */
export function createRound({ layout = 'portrait', heat = 0.3 } = {}) {
  const d = 150
  const players =
    layout === 'portrait'
      ? [makePlayer(0, 0, d), makePlayer(1, 0, -d)]
      : [makePlayer(0, -d, 0), makePlayer(1, d, 0)]
  return {
    phase: 'countdown', // countdown → fight → over
    countdown: COUNTDOWN,
    lastCount: COUNTDOWN + 1,
    t: 0, // fight time
    arenaR: ARENA_R,
    heat,
    bpm: 70,
    beat: 0,
    players,
    powerups: [],
    spawnT: rand(2, 3.5),
    slowmo: 0,
    winner: null, // 0 | 1 | 'draw'
    overT: 0,
    events: [], // drained by the caller
  }
}

/** Advance the round by dt seconds. inputs: [{x, y, dash}, {x, y, dash}] with x/y in -1..1. */
export function step(s, inputs, rawDt) {
  const dt = s.slowmo > 0 ? rawDt * 0.35 : rawDt
  s.slowmo = Math.max(0, s.slowmo - rawDt)

  // Heartbeat speeds up with the match's heat and as the ring closes in.
  const squeeze = 1 - (s.arenaR - MIN_ARENA_R) / (ARENA_R - MIN_ARENA_R)
  s.bpm = 66 + s.heat * 34 + squeeze * 34
  const prevBeat = Math.floor(s.beat)
  s.beat += (rawDt * s.bpm) / 60
  if (Math.floor(s.beat) !== prevBeat) s.events.push({ type: 'heartbeat' })

  if (s.phase === 'countdown') {
    s.countdown -= rawDt
    const c = Math.ceil(s.countdown)
    if (c !== s.lastCount && c > 0) {
      s.lastCount = c
      s.events.push({ type: 'count', n: c })
    }
    if (s.countdown <= 0) {
      s.phase = 'fight'
      s.events.push({ type: 'go' })
    }
  } else if (s.phase === 'fight') {
    s.t += dt
    if (s.t > SHRINK_DELAY) s.arenaR = Math.max(MIN_ARENA_R, s.arenaR - SHRINK_RATE * dt)
    spawnPowerups(s, dt)
  } else {
    s.overT += rawDt
  }

  const live = s.phase === 'fight'
  const [a, b] = s.players
  updatePlayer(s, a, live ? inputs[0] : NO_INPUT, dt)
  updatePlayer(s, b, live ? inputs[1] : NO_INPUT, dt)
  collide(s, a, b)
  checkEdges(s)
  updatePowerups(s, dt)
  updateBlush(s, dt)
  if (s.phase === 'fight') checkRoundEnd(s)
}

function updatePlayer(s, p, inp, dt) {
  const e = p.effects
  for (const k of EFFECTS) if (e[k] > 0) e[k] = Math.max(0, e[k] - dt)
  p.dashCd = Math.max(0, p.dashCd - dt)
  p.dashT = Math.max(0, p.dashT - dt)
  p.hitFlash = Math.max(0, p.hitFlash - dt * 3)
  const targetR = PLAYER_R * (e.heavy > 0 ? 1.45 : 1)
  p.r += (targetR - p.r) * Math.min(1, dt * 10)

  if (p.falling > 0) {
    p.falling += dt
    const damp = Math.exp(-1.5 * dt)
    p.vx *= damp
    p.vy *= damp
    p.x += p.vx * dt
    p.y += p.vy * dt
    if (p.falling >= FALL_TIME) p.out = true
    return
  }

  let ix = inp.x
  let iy = inp.y
  const m = Math.hypot(ix, iy)
  if (m > 1) {
    ix /= m
    iy /= m
  }
  if (e.tipsy > 0) {
    ix = -ix
    iy = -iy
  }

  const accel = ACCEL * (e.rush > 0 ? 1.6 : 1) * (e.cuffs > 0 ? 0.5 : 1) * (e.heavy > 0 ? 0.92 : 1)
  p.vx += ix * accel * dt
  p.vy += iy * accel * dt
  const damp = Math.exp(-DAMPING * dt)
  p.vx *= damp
  p.vy *= damp

  if (m > 0.15) {
    const n = Math.hypot(ix, iy)
    p.fx = ix / n
    p.fy = iy / n
  }

  if (inp.dash) {
    if (e.cuffs > 0) {
      s.events.push({ type: 'denied', player: p.id })
    } else if (p.dashCd <= 0) {
      const imp = DASH_IMPULSE * (e.rush > 0 ? 1.15 : 1)
      p.vx += p.fx * imp
      p.vy += p.fy * imp
      p.dashCd = DASH_COOLDOWN
      p.dashT = DASH_TIME
      s.events.push({ type: 'dash', player: p.id, x: p.x, y: p.y, fx: p.fx, fy: p.fy, r: p.r })
    }
  }

  p.x += p.vx * dt
  p.y += p.vy * dt
}

const massOf = (p) => (p.effects.heavy > 0 ? 2.2 : 1) * (p.effects.shield > 0 ? 5 : 1)

function collide(s, a, b) {
  if (a.falling > 0 || b.falling > 0) return
  const dx = b.x - a.x
  const dy = b.y - a.y
  const d = Math.hypot(dx, dy) || 0.001
  const minD = a.r + b.r
  if (d >= minD) return

  const nx = dx / d
  const ny = dy / d
  const ia = 1 / massOf(a)
  const ib = 1 / massOf(b)
  const overlap = minD - d
  a.x -= (nx * overlap * ia) / (ia + ib)
  a.y -= (ny * overlap * ia) / (ia + ib)
  b.x += (nx * overlap * ib) / (ia + ib)
  b.y += (ny * overlap * ib) / (ia + ib)

  const vrel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
  if (vrel <= 0) return
  const j = ((1 + RESTITUTION) * vrel) / (ia + ib)
  a.vx -= j * ia * nx
  a.vy -= j * ia * ny
  b.vx += j * ib * nx
  b.vy += j * ib * ny

  // A dash makes the hit land harder; "Hard to Get" bounces the other player off.
  if (a.dashT > 0) {
    b.vx += nx * 170 * ib
    b.vy += ny * 170 * ib
  }
  if (b.dashT > 0) {
    a.vx -= nx * 170 * ia
    a.vy -= ny * 170 * ia
  }
  if (a.effects.shield > 0) {
    b.vx += nx * 230
    b.vy += ny * 230
  }
  if (b.effects.shield > 0) {
    a.vx -= nx * 230
    a.vy -= ny * 230
  }

  if (vrel > 70) {
    const power = clamp(vrel / 900, 0, 1)
    a.hitFlash = b.hitFlash = 0.4 + power * 0.6
    s.events.push({ type: 'bump', x: a.x + nx * a.r, y: a.y + ny * a.r, nx, ny, power })
  }
}

function checkEdges(s) {
  for (const p of s.players) {
    if (p.falling > 0) continue
    if (Math.hypot(p.x, p.y) > s.arenaR) {
      p.falling = 1e-4
      p.fellAt = s.t + s.overT
      if (s.phase === 'fight') s.slowmo = 0.7
      s.events.push({ type: 'fall', player: p.id, x: p.x, y: p.y })
    }
  }
}

function checkRoundEnd(s) {
  const [a, b] = s.players
  const midFall = (a.falling > 0 && !a.out) || (b.falling > 0 && !b.out)
  if (!(a.out || b.out) || midFall) return
  s.phase = 'over'
  // First one out loses; only a near-simultaneous double fall is a draw.
  if (a.out && b.out) {
    const gap = a.fellAt - b.fellAt
    s.winner = Math.abs(gap) < 0.12 ? 'draw' : gap < 0 ? 1 : 0
  } else {
    s.winner = a.out ? 1 : 0
  }
  const w = s.winner === 'draw' ? null : s.players[s.winner]
  s.events.push({ type: 'roundOver', winner: s.winner, x: w?.x ?? 0, y: w?.y ?? 0 })
}

function spawnPowerups(s, dt) {
  s.spawnT -= dt
  if (s.spawnT > 0) return
  if (s.powerups.length >= 2 || s.arenaR < 90) {
    s.spawnT = 1
    return
  }
  for (let tries = 0; tries < 14; tries++) {
    const ang = rand(0, Math.PI * 2)
    const rr = Math.sqrt(Math.random()) * s.arenaR * 0.7
    const x = Math.cos(ang) * rr
    const y = Math.sin(ang) * rr
    const clearOfPlayers = s.players.every((p) => Math.hypot(p.x - x, p.y - y) > 90)
    const clearOfOthers = s.powerups.every((q) => Math.hypot(q.x - x, q.y - y) > 70)
    if (clearOfPlayers && clearOfOthers) {
      s.powerups.push({ kind: pick(POWERUP_KINDS), x, y, age: 0, life: 11 })
      s.events.push({ type: 'spawn' })
      break
    }
  }
  s.spawnT = rand(3.2, 5.5)
}

function updatePowerups(s, dt) {
  for (let i = s.powerups.length - 1; i >= 0; i--) {
    const pu = s.powerups[i]
    pu.age += dt
    pu.life -= dt
    if (pu.life <= 0 || Math.hypot(pu.x, pu.y) > s.arenaR - 8) {
      s.events.push({ type: 'expire', kind: pu.kind, x: pu.x, y: pu.y })
      s.powerups.splice(i, 1)
      continue
    }
    if (s.phase !== 'fight') continue
    for (const p of s.players) {
      if (p.falling > 0) continue
      if (Math.hypot(p.x - pu.x, p.y - pu.y) < p.r + POWERUP_R) {
        applyPowerup(s, p, s.players[1 - p.id], pu)
        s.powerups.splice(i, 1)
        break
      }
    }
  }
}

function applyPowerup(s, p, o, pu) {
  const def = POWERUPS[pu.kind]
  const target = def.target === 'self' ? p : o

  if (pu.kind === 'kiss') {
    const dx = o.x - p.x
    const dy = o.y - p.y
    const d = Math.hypot(dx, dy) || 1
    const strength =
      (760 * clamp(1.2 - d / 450, 0.45, 1) * (o.effects.shield > 0 ? 0.35 : 1)) /
      (o.effects.heavy > 0 ? 1.6 : 1)
    o.vx += (dx / d) * strength
    o.vy += (dy / d) * strength
    o.hitFlash = 1
  } else {
    target.effects[pu.kind] = def.dur
  }
  s.events.push({
    type: 'pickup',
    kind: pu.kind,
    player: p.id,
    target: def.target === 'self' ? p.id : o.id,
    x: pu.x,
    y: pu.y,
    px: p.x,
    py: p.y,
    tx: target.x,
    ty: target.y - target.r,
  })
}

/** Blush when the two get close (or just got hit). */
function updateBlush(s, dt) {
  const [a, b] = s.players
  const close = Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + 45 ? 1 : 0
  for (const p of s.players) {
    const target = Math.max(close, p.hitFlash)
    p.blush += (target - p.blush) * Math.min(1, dt * 4)
  }
}

// ---------- network snapshots (host → guest) ----------
const PHASES = ['countdown', 'fight', 'over']
const q1 = (v) => Math.round(v * 10) / 10
const q2 = (v) => Math.round(v * 100) / 100

/** Compact copy of what a guest needs to draw the round. */
export function encodeSnapshot(s) {
  return {
    ph: PHASES.indexOf(s.phase),
    cd: q2(s.countdown),
    t: q2(s.t),
    ar: q1(s.arenaR),
    bpm: q1(s.bpm),
    bt: q2(s.beat),
    h: q2(s.heat),
    w: s.winner,
    ot: q2(s.overT),
    p: s.players.map((p) => [
      q1(p.x),
      q1(p.y),
      q1(p.r),
      q2(p.fx),
      q2(p.fy),
      q2(p.dashCd),
      q2(p.dashT),
      q2(p.falling),
      p.out ? 1 : 0,
      q2(p.hitFlash),
      q2(p.blush),
      ...EFFECTS.map((k) => q1(p.effects[k])),
    ]),
    u: s.powerups.map((u) => [POWERUP_KINDS.indexOf(u.kind), q1(u.x), q1(u.y), q2(u.age), q2(u.life)]),
  }
}

export function decodeSnapshot(d) {
  return {
    phase: PHASES[d.ph] ?? 'countdown',
    countdown: d.cd,
    t: d.t,
    arenaR: d.ar,
    bpm: d.bpm,
    beat: d.bt,
    heat: d.h,
    winner: d.w,
    overT: d.ot,
    players: d.p.map((a, id) => ({
      id,
      x: a[0],
      y: a[1],
      r: a[2],
      fx: a[3],
      fy: a[4],
      dashCd: a[5],
      dashT: a[6],
      falling: a[7],
      out: !!a[8],
      hitFlash: a[9],
      blush: a[10],
      effects: Object.fromEntries(EFFECTS.map((k, i) => [k, a[11 + i]])),
    })),
    powerups: d.u.map((a) => ({ kind: POWERUP_KINDS[a[0]], x: a[1], y: a[2], age: a[3], life: a[4] })),
  }
}

const lerp = (a, b, k) => a + (b - a) * k

/** Blend two decoded snapshots for smooth motion between network updates. */
export function blendSnapshots(a, b, k) {
  if (k <= 0) return a
  if (k >= 1) return b
  return {
    ...b,
    arenaR: lerp(a.arenaR, b.arenaR, k),
    players: b.players.map((pb, i) => {
      const pa = a.players[i]
      const fx = lerp(pa.fx, pb.fx, k)
      const fy = lerp(pa.fy, pb.fy, k)
      const n = Math.hypot(fx, fy) || 1
      return {
        ...pb,
        x: lerp(pa.x, pb.x, k),
        y: lerp(pa.y, pb.y, k),
        r: lerp(pa.r, pb.r, k),
        fx: fx / n,
        fy: fy / n,
        falling: lerp(pa.falling, pb.falling, k),
        blush: lerp(pa.blush, pb.blush, k),
      }
    }),
    powerups: b.powerups.map((ub, i) => {
      const ua = a.powerups[i]
      return ua && ua.kind === ub.kind && Math.hypot(ua.x - ub.x, ua.y - ub.y) < 1
        ? { ...ub, age: lerp(ua.age, ub.age, k) }
        : ub
    }),
  }
}
