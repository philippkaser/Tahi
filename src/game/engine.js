// Pure game simulation: no DOM, no React. One round of sumo in a shrinking ring.
// World units: the arena starts with a radius of 300, centred on (0, 0). +y is screen-down.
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
const MAX_PARTICLES = 360

const NO_INPUT = { x: 0, y: 0, dash: false }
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
    effects: { rush: 0, thicc: 0, shield: 0, tipsy: 0, cuffs: 0 },
    trail: [],
  }
}

/** Player 1 (id 0) sits at the bottom (portrait) or left (landscape). */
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
    time: 0, // total (slow-mo aware) time, for animation
    t: 0, // fight time
    arenaR: ARENA_R,
    heat,
    bpm: 70,
    beat: 0,
    players,
    powerups: [],
    spawnT: rand(2, 3.5),
    particles: [],
    rings: [],
    labels: [],
    shake: 0,
    slowmo: 0,
    winner: null, // 0 | 1 | 'draw'
    overT: 0,
    events: [], // drained by the caller (sound, haptics)
  }
}

/** Advance the round by dt seconds. inputs: [{x, y, dash}, {x, y, dash}] with x/y in -1..1. */
export function step(s, inputs, rawDt) {
  const dt = s.slowmo > 0 ? rawDt * 0.35 : rawDt
  s.slowmo = Math.max(0, s.slowmo - rawDt)
  s.time += dt
  s.shake = Math.max(0, s.shake - rawDt * 40)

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
  updateFx(s, dt)
  if (s.phase === 'fight') checkRoundEnd(s)
}

function updatePlayer(s, p, inp, dt) {
  const e = p.effects
  for (const k in e) if (e[k] > 0) e[k] = Math.max(0, e[k] - dt)
  p.dashCd = Math.max(0, p.dashCd - dt)
  p.dashT = Math.max(0, p.dashT - dt)
  p.hitFlash = Math.max(0, p.hitFlash - dt * 3)
  const targetR = PLAYER_R * (e.thicc > 0 ? 1.45 : 1)
  p.r += (targetR - p.r) * Math.min(1, dt * 10)

  if (p.falling > 0) {
    p.falling += dt
    const damp = Math.exp(-1.5 * dt)
    p.vx *= damp
    p.vy *= damp
    p.x += p.vx * dt
    p.y += p.vy * dt
    if (p.falling >= FALL_TIME) p.out = true
    pushTrail(p)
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

  const accel = ACCEL * (e.rush > 0 ? 1.6 : 1) * (e.cuffs > 0 ? 0.5 : 1) * (e.thicc > 0 ? 0.92 : 1)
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
      s.events.push({ type: 'dash', player: p.id })
      for (let i = 0; i < 10; i++) {
        addParticle(s, {
          x: p.x - p.fx * p.r,
          y: p.y - p.fy * p.r,
          vx: -p.fx * rand(80, 260) + rand(-90, 90),
          vy: -p.fy * rand(80, 260) + rand(-90, 90),
          life: rand(0.25, 0.5),
          kind: 'spark',
          color: '#ffe3f0',
          size: rand(2, 4),
        })
      }
    }
  }

  p.x += p.vx * dt
  p.y += p.vy * dt

  if (e.rush > 0 && Math.random() < dt * 45) {
    addParticle(s, {
      x: p.x + rand(-p.r, p.r) * 0.6,
      y: p.y + rand(-p.r, p.r) * 0.6,
      vx: -p.vx * 0.3 + rand(-30, 30),
      vy: -p.vy * 0.3 + rand(-30, 30),
      life: rand(0.3, 0.55),
      kind: 'spark',
      color: pick(['#ff7a3d', '#ffb13d', '#ff3d6a']),
      size: rand(3, 6),
    })
  }
  pushTrail(p)
}

function pushTrail(p) {
  p.trail.push(p.x, p.y)
  if (p.trail.length > 20) p.trail.splice(0, 2)
}

const massOf = (p) => (p.effects.thicc > 0 ? 2.2 : 1) * (p.effects.shield > 0 ? 5 : 1)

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
    const cx = a.x + nx * a.r
    const cy = a.y + ny * a.r
    s.events.push({ type: 'bump', power })
    s.shake = Math.max(s.shake, 3 + power * 10)
    a.hitFlash = b.hitFlash = 0.4 + power * 0.6
    const n = 3 + Math.round(power * 10)
    for (let i = 0; i < n; i++) {
      const ang = Math.atan2(ny, nx) + Math.PI / 2 + rand(-0.9, 0.9) + (i % 2 ? Math.PI : 0)
      const sp = rand(60, 200) * (0.6 + power)
      addParticle(s, {
        x: cx,
        y: cy,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        life: rand(0.5, 0.9),
        kind: i % 3 === 0 ? 'spark' : 'heart',
        color: pick(['#ff3d7f', '#ff7aa8', '#ffd1e1', '#c03dff']),
        size: rand(5, 9),
        spin: rand(-3, 3),
      })
    }
  }
}

function checkEdges(s) {
  for (const p of s.players) {
    if (p.falling > 0) continue
    if (Math.hypot(p.x, p.y) > s.arenaR) {
      p.falling = 1e-4
      p.fellAt = s.time
      s.events.push({ type: 'fall', player: p.id })
      if (s.phase === 'fight') s.slowmo = 0.7
      s.shake = 16
      for (let i = 0; i < 16; i++) {
        const ang = rand(0, Math.PI * 2)
        const sp = rand(60, 220)
        addParticle(s, {
          x: p.x,
          y: p.y,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp,
          life: rand(0.4, 0.8),
          kind: 'spark',
          color: '#ffffff',
          size: rand(2, 4),
        })
      }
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
  s.events.push({ type: 'roundOver', winner: s.winner })
  if (s.winner !== 'draw') {
    const w = s.players[s.winner]
    for (let i = 0; i < 28; i++) {
      const ang = rand(0, Math.PI * 2)
      const sp = rand(80, 260)
      addParticle(s, {
        x: w.x,
        y: w.y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 40,
        life: rand(0.8, 1.6),
        kind: 'heart',
        color: pick(['#ff3d7f', '#ff7aa8', '#ffd1e1', '#ffcf70']),
        size: rand(6, 12),
        spin: rand(-3, 3),
      })
    }
  }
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
      puff(s, pu.x, pu.y, POWERUPS[pu.kind].color, 8)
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
  s.events.push({ type: 'pickup', kind: pu.kind, player: p.id })
  s.rings.push({ x: pu.x, y: pu.y, r: POWERUP_R, maxR: 90, life: 0.45, max: 0.45, color: def.color, width: 4 })
  puff(s, pu.x, pu.y, def.color, 12)

  if (pu.kind === 'kiss') {
    const dx = o.x - p.x
    const dy = o.y - p.y
    const d = Math.hypot(dx, dy) || 1
    const strength =
      (760 * clamp(1.2 - d / 450, 0.45, 1) * (o.effects.shield > 0 ? 0.35 : 1)) /
      (o.effects.thicc > 0 ? 1.6 : 1)
    o.vx += (dx / d) * strength
    o.vy += (dy / d) * strength
    o.hitFlash = 1
    s.shake = 12
    s.rings.push({ x: p.x, y: p.y, r: p.r, maxR: 460, life: 0.6, max: 0.6, color: def.color, width: 10 })
    for (let i = 0; i < 26; i++) {
      const ang = (i / 26) * Math.PI * 2
      const sp = rand(220, 360)
      addParticle(s, {
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        life: rand(0.5, 0.8),
        kind: 'heart',
        color: pick(['#ff2d6f', '#ff7aa8', '#ffd1e1']),
        size: rand(7, 11),
        spin: rand(-2, 2),
      })
    }
    addLabel(s, p, def.name + '!')
    return
  }

  if (def.target === 'self') {
    p.effects[pu.kind] = def.dur
    addLabel(s, p, def.name + '!')
  } else {
    o.effects[pu.kind] = def.dur
    addLabel(s, o, def.name + '!')
  }
}

function addLabel(s, p, text) {
  s.labels.push({ x: p.x, y: p.y - p.r - 18, text, owner: p.id, life: 1.3, max: 1.3 })
}

function puff(s, x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const ang = rand(0, Math.PI * 2)
    const sp = rand(40, 150)
    addParticle(s, {
      x,
      y,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp,
      life: rand(0.3, 0.6),
      kind: 'spark',
      color,
      size: rand(2, 5),
    })
  }
}

function addParticle(s, p) {
  p.max = p.life
  p.rot = p.rot ?? rand(-0.4, 0.4)
  p.spin = p.spin ?? 0
  s.particles.push(p)
  if (s.particles.length > MAX_PARTICLES) s.particles.shift()
}

function updateFx(s, dt) {
  for (let i = s.particles.length - 1; i >= 0; i--) {
    const q = s.particles[i]
    q.life -= dt
    if (q.life <= 0) {
      s.particles.splice(i, 1)
      continue
    }
    const damp = Math.exp(-2.2 * dt)
    q.vx *= damp
    q.vy *= damp
    if (q.kind === 'heart') q.vy -= 40 * dt // hearts float up a little
    q.x += q.vx * dt
    q.y += q.vy * dt
    q.rot += q.spin * dt
  }
  for (let i = s.rings.length - 1; i >= 0; i--) {
    const r = s.rings[i]
    r.life -= dt
    if (r.life <= 0) s.rings.splice(i, 1)
    else r.r += ((r.maxR - r.r) * dt) / Math.max(0.05, r.life)
  }
  for (let i = s.labels.length - 1; i >= 0; i--) {
    const l = s.labels[i]
    l.life -= dt
    l.y -= 26 * dt
    if (l.life <= 0) s.labels.splice(i, 1)
  }
  // Blush when the two get close (or just got hit).
  const [a, b] = s.players
  const close = Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + 45 ? 1 : 0
  for (const p of s.players) {
    const target = Math.max(close, p.hitFlash)
    p.blush += (target - p.blush) * Math.min(1, dt * 4)
  }
}
