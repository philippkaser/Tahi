// Visual effects built from engine events: petals, sparks, shockwave rings, floating labels,
// screen shake, motion trails. Runs identically on the host and on a guest's phone.
import { POWERUPS } from './powerups.js'

const MAX_PARTICLES = 320
const rand = (a, b) => a + Math.random() * (b - a)
const pick = (list) => list[Math.floor(Math.random() * list.length)]

const PETALS = ['#ec4b3c', '#c8302a', '#f29f95', '#efe3cf']
const CREAM = '#f4e9d8'

export function createFx() {
  return { particles: [], rings: [], labels: [], shake: 0, time: 0, trails: [[], []] }
}

function add(fx, p) {
  p.max = p.life
  p.rot ??= rand(0, Math.PI)
  p.spin ??= rand(-3, 3)
  fx.particles.push(p)
  if (fx.particles.length > MAX_PARTICLES) fx.particles.shift()
}

function burst(fx, x, y, n, { speed = [60, 200], life = [0.4, 0.8], kind = 'spark', colors = [CREAM], size = [2, 4] }) {
  for (let i = 0; i < n; i++) {
    const ang = rand(0, Math.PI * 2)
    const sp = rand(...speed)
    add(fx, {
      x,
      y,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp,
      life: rand(...life),
      kind,
      color: pick(colors),
      size: rand(...size),
    })
  }
}

/** Turn one engine event into visuals. */
export function fxEvent(fx, e) {
  switch (e.type) {
    case 'bump': {
      fx.shake = Math.max(fx.shake, 3 + e.power * 10)
      const n = 3 + Math.round(e.power * 10)
      for (let i = 0; i < n; i++) {
        // Spray sideways from the point of contact.
        const ang = Math.atan2(e.ny, e.nx) + Math.PI / 2 + rand(-0.9, 0.9) + (i % 2 ? Math.PI : 0)
        const sp = rand(60, 200) * (0.6 + e.power)
        add(fx, {
          x: e.x,
          y: e.y,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp,
          life: rand(0.5, 0.9),
          kind: i % 3 === 0 ? 'spark' : 'petal',
          color: i % 3 === 0 ? CREAM : pick(PETALS),
          size: rand(5, 9),
        })
      }
      break
    }
    case 'dash':
      for (let i = 0; i < 10; i++) {
        add(fx, {
          x: e.x - e.fx * e.r,
          y: e.y - e.fy * e.r,
          vx: -e.fx * rand(80, 260) + rand(-90, 90),
          vy: -e.fy * rand(80, 260) + rand(-90, 90),
          life: rand(0.25, 0.5),
          kind: 'spark',
          color: CREAM,
          size: rand(1.5, 3.5),
        })
      }
      break
    case 'fall':
      fx.shake = 16
      burst(fx, e.x, e.y, 16, { speed: [60, 220], life: [0.4, 0.8] })
      break
    case 'pickup': {
      const def = POWERUPS[e.kind]
      fx.rings.push({ x: e.x, y: e.y, r: 18, maxR: 90, life: 0.45, max: 0.45, color: def.color, width: 3 })
      burst(fx, e.x, e.y, 12, { speed: [40, 150], life: [0.3, 0.6], colors: [def.color] })
      if (e.kind === 'kiss') {
        fx.shake = 12
        fx.rings.push({ x: e.px, y: e.py, r: 26, maxR: 460, life: 0.6, max: 0.6, color: def.color, width: 8 })
        for (let i = 0; i < 24; i++) {
          const ang = (i / 24) * Math.PI * 2
          const sp = rand(220, 360)
          add(fx, {
            x: e.px,
            y: e.py,
            vx: Math.cos(ang) * sp,
            vy: Math.sin(ang) * sp,
            life: rand(0.5, 0.8),
            kind: 'petal',
            color: pick(PETALS),
            size: rand(7, 11),
          })
        }
      }
      fx.labels.push({ x: e.tx, y: e.ty - 18, text: def.name, owner: e.target, life: 1.4, max: 1.4 })
      break
    }
    case 'expire':
      burst(fx, e.x, e.y, 8, { speed: [40, 150], life: [0.3, 0.6], colors: [POWERUPS[e.kind].color] })
      break
    case 'roundOver':
      if (e.winner !== 'draw') {
        for (let i = 0; i < 30; i++) {
          const ang = rand(0, Math.PI * 2)
          const sp = rand(80, 260)
          add(fx, {
            x: e.x,
            y: e.y,
            vx: Math.cos(ang) * sp,
            vy: Math.sin(ang) * sp - 40,
            life: rand(0.9, 1.7),
            kind: 'petal',
            color: pick(PETALS),
            size: rand(7, 12),
          })
        }
      }
      break
  }
}

/** Advance effects; `state` gives current player positions (trails, flames). */
export function fxUpdate(fx, dt, state) {
  fx.time += dt
  fx.shake = Math.max(0, fx.shake - dt * 40)
  for (let i = fx.particles.length - 1; i >= 0; i--) {
    const q = fx.particles[i]
    q.life -= dt
    if (q.life <= 0) {
      fx.particles.splice(i, 1)
      continue
    }
    const damp = Math.exp(-2.2 * dt)
    q.vx *= damp
    q.vy *= damp
    if (q.kind === 'petal') q.vy += 25 * dt // petals drift and settle
    q.x += q.vx * dt
    q.y += q.vy * dt
    q.rot += q.spin * dt
  }
  for (let i = fx.rings.length - 1; i >= 0; i--) {
    const r = fx.rings[i]
    r.life -= dt
    if (r.life <= 0) fx.rings.splice(i, 1)
    else r.r += ((r.maxR - r.r) * dt) / Math.max(0.05, r.life)
  }
  for (let i = fx.labels.length - 1; i >= 0; i--) {
    const l = fx.labels[i]
    l.life -= dt
    l.y -= 24 * dt
    if (l.life <= 0) fx.labels.splice(i, 1)
  }
  if (!state) return
  state.players.forEach((p, i) => {
    const t = fx.trails[i]
    t.push(p.x, p.y)
    if (t.length > 20) t.splice(0, 2)
    if (p.effects.rush > 0 && p.falling <= 0 && Math.random() < dt * 45) {
      add(fx, {
        x: p.x + rand(-p.r, p.r) * 0.6,
        y: p.y + rand(-p.r, p.r) * 0.6,
        vx: rand(-30, 30),
        vy: rand(-30, 30),
        life: rand(0.3, 0.55),
        kind: 'spark',
        color: pick(['#f0873c', '#f6b35b', '#ec4b3c']),
        size: rand(2.5, 5),
      })
    }
  })
}
