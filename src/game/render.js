// Canvas 2D renderer. Everything sultry lives here: the pulsing ring, glows, blushing orbs.
import { ARENA_R, MIN_ARENA_R, POWERUP_R, FALL_TIME, DASH_COOLDOWN } from './engine.js'
import { POWERUPS } from './powerups.js'

const TAU = Math.PI * 2
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const DISPLAY_FONT = '"Playfair Display", "Bodoni 72", Didot, Georgia, "Times New Roman", serif'
const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'

// ---------- colour helpers ----------
function hexToRgb(hex) {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
export function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex)
  return `rgba(${r},${g},${b},${a})`
}
/** amt > 0 mixes toward white, amt < 0 toward black. */
function shade(hex, amt) {
  const [r, g, b] = hexToRgb(hex)
  const t = amt > 0 ? 255 : 0
  const k = Math.abs(amt)
  const m = (c) => Math.round(c + (t - c) * k)
  return `rgb(${m(r)},${m(g)},${m(b)})`
}

// ---------- cached sprites ----------
const sprites = new Map()
function glowSprite(color) {
  const key = 'glow' + color
  if (!sprites.has(key)) {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, rgba(color, 0.85))
    grad.addColorStop(0.35, rgba(color, 0.32))
    grad.addColorStop(1, rgba(color, 0))
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
    sprites.set(key, c)
  }
  return sprites.get(key)
}
function emojiSprite(ch) {
  const key = 'emoji' + ch
  if (!sprites.has(key)) {
    const c = document.createElement('canvas')
    c.width = c.height = 96
    const g = c.getContext('2d')
    g.font = `68px ${EMOJI_FONT}`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(ch, 48, 54)
    sprites.set(key, c)
  }
  return sprites.get(key)
}

function heartPath(ctx, x, y, size) {
  const s = size / 2
  ctx.moveTo(x, y + s * 0.9)
  ctx.bezierCurveTo(x - s * 1.6, y - s * 0.1, x - s * 0.6, y - s * 1.3, x, y - s * 0.45)
  ctx.bezierCurveTo(x + s * 0.6, y - s * 1.3, x + s * 1.6, y - s * 0.1, x, y + s * 0.9)
}

// ---------- layout ----------
export function computeView(w, h, safe = { top: 0, right: 0, bottom: 0, left: 0 }) {
  const layout = w >= h ? 'landscape' : 'portrait'
  const radiusPx = layout === 'portrait' ? Math.min(w * 0.45, h * 0.35) : Math.min(h * 0.42, w * 0.3)
  const br = clamp(Math.min(w, h) * 0.1, 32, 46)
  const m = br + 18
  const buttons =
    layout === 'portrait'
      ? [
          { x: w - m - safe.right, y: h - m - safe.bottom, r: br },
          { x: m + safe.left, y: m + safe.top, r: br },
        ]
      : [
          { x: m + safe.left, y: h - m - safe.bottom, r: br },
          { x: w - m - safe.right, y: h - m - safe.bottom, r: br },
        ]
  return {
    w,
    h,
    layout,
    scale: radiusPx / ARENA_R,
    cx: w / 2,
    cy: h / 2,
    buttons,
    stickMax: clamp(Math.min(w, h) * 0.13, 40, 70),
  }
}

/**
 * Where seat text goes. In portrait each player gets the free strip between the ring and their
 * edge of the phone (P2's copy is rotated 180°). `dy` is measured from the centre of the screen.
 */
function seatSlots(view, withHints) {
  const R = view.scale * ARENA_R
  const base = Math.min(view.w, view.h)
  const hintSize = Math.round(clamp(base * 0.038, 13, 17))
  if (view.layout !== 'portrait') {
    return { hintDy: Math.max(-view.cy + 10, -R - hintSize * 3), bigDy: 0, bigSize: base * 0.2, hintSize }
  }
  const space = view.h / 2 - R // ring edge → screen edge
  const hud = 64 // keep clear of the score pill / dash button row
  const hintDy = R + 12
  const top = withHints ? 12 + hintSize * 2.6 : 8
  const bigSize = clamp(Math.min(base * 0.2, space - top - hud), 28, base * 0.2)
  return { hintDy, bigDy: R + top + bigSize * 0.55, bigSize, hintSize }
}

/** Calls cb once per seat with an upright frame for that player. */
function forEachSeat(view, dy, cb) {
  if (view.layout === 'portrait') {
    cb(view.cx, view.cy + dy, 0)
    cb(view.cx, view.cy - dy, Math.PI)
  } else {
    cb(view.cx, view.cy + dy, 0)
  }
}

const seatRotation = (view, owner) => (view.layout === 'portrait' && owner === 1 ? Math.PI : 0)

function heartPulse(s) {
  const frac = s.beat - Math.floor(s.beat)
  const since = (frac * 60) / s.bpm
  const env = (x) => (x < 0 ? 0 : Math.exp(-x * 9))
  return clamp(env(since) + 0.6 * env(since - 0.19), 0, 1)
}

// ---------- main ----------
/**
 * opts: { dpr, input, colors, names, goWord, showHints }
 */
export function render(ctx, s, view, opts) {
  const { w, h, scale, cx, cy } = view
  const pulse = heartPulse(s)
  const squeeze = clamp(1 - (s.arenaR - MIN_ARENA_R) / (ARENA_R - MIN_ARENA_R), 0, 1)

  ctx.setTransform(opts.dpr, 0, 0, opts.dpr, 0, 0)
  drawBackground(ctx, s, view, pulse, squeeze)

  const shakeX = (Math.random() - 0.5) * s.shake
  const shakeY = (Math.random() - 0.5) * s.shake
  ctx.save()
  ctx.translate(cx + shakeX, cy + shakeY)
  ctx.scale(scale, scale)
  drawArena(ctx, s, pulse, squeeze)
  for (const pu of s.powerups) drawPowerup(ctx, pu)
  s.players.forEach((p, i) => drawTrail(ctx, p, opts.colors[i]))
  s.players.forEach((p, i) => drawPlayer(ctx, s, p, opts.colors[i]))
  drawParticles(ctx, s)
  drawRings(ctx, s)
  drawLabels(ctx, s, view)
  if (s.phase === 'countdown' || (s.phase === 'fight' && s.t < 1.5)) drawNameTags(ctx, s, view, opts)
  ctx.restore()

  drawControls(ctx, s, view, opts)
  drawCallouts(ctx, s, view, opts)
}

function drawBackground(ctx, s, view, pulse, squeeze) {
  const { w, h, cx, cy } = view
  ctx.fillStyle = '#07020a'
  ctx.fillRect(0, 0, w, h)
  const heat = s.heat
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.75)
  const r = Math.round(40 + heat * 40 + pulse * 22)
  const gg = Math.round(8 + pulse * 4)
  const b = Math.round(38 + (1 - heat) * 18 + pulse * 10)
  g.addColorStop(0, `rgb(${r},${gg},${b})`)
  g.addColorStop(0.55, `rgb(${Math.round(r * 0.45)},${Math.round(gg * 0.5)},${Math.round(b * 0.5)})`)
  g.addColorStop(1, '#07020a')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)

  // A red heartbeat creeping in from the edges as the ring closes.
  const edge = (0.08 + heat * 0.1 + squeeze * 0.35) * (0.45 + pulse * 0.55)
  if (edge > 0.01) {
    const v = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.45, cx, cy, Math.max(w, h) * 0.75)
    v.addColorStop(0, 'rgba(255,20,80,0)')
    v.addColorStop(1, `rgba(255,20,80,${edge})`)
    ctx.fillStyle = v
    ctx.fillRect(0, 0, w, h)
  }
}

function drawArena(ctx, s, pulse, squeeze) {
  const R = s.arenaR
  if (R < ARENA_R - 1) {
    ctx.setLineDash([10, 14])
    ctx.lineWidth = 2
    ctx.strokeStyle = 'rgba(255,80,150,0.18)'
    ctx.beginPath()
    ctx.arc(0, 0, ARENA_R, 0, TAU)
    ctx.stroke()
    ctx.setLineDash([])
  }

  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = 0.25 + pulse * 0.22 + squeeze * 0.2
  const gs = R * 2.7
  ctx.drawImage(glowSprite(squeeze > 0.05 ? '#ff2a4a' : '#ff3d9a'), -gs / 2, -gs / 2, gs, gs)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'

  const g = ctx.createRadialGradient(0, -R * 0.2, R * 0.05, 0, 0, R)
  g.addColorStop(0, '#45143f')
  g.addColorStop(0.7, '#2a0b2a')
  g.addColorStop(1, '#170515')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, R, 0, TAU)
  ctx.fill()

  ctx.lineWidth = 1.5
  ctx.strokeStyle = 'rgba(255,130,200,0.08)'
  for (const k of [0.36, 0.7]) {
    ctx.beginPath()
    ctx.arc(0, 0, R * k, 0, TAU)
    ctx.stroke()
  }

  ctx.fillStyle = `rgba(255,60,140,${0.06 + pulse * 0.09})`
  ctx.beginPath()
  heartPath(ctx, 0, R * 0.04, R * 0.34 * (1 + pulse * 0.05))
  ctx.fill()

  const rim = squeeze > 0.05 ? '#ff2a4a' : '#ff4fa3'
  const flicker = squeeze > 0.05 ? 0.75 + Math.random() * 0.25 : 1
  ctx.strokeStyle = rgba(rim, 0.16 * flicker)
  ctx.lineWidth = 18
  ctx.beginPath()
  ctx.arc(0, 0, R, 0, TAU)
  ctx.stroke()
  ctx.strokeStyle = rgba(rim, (0.7 + pulse * 0.3) * flicker)
  ctx.lineWidth = 4
  ctx.stroke()
}

function drawPowerup(ctx, pu) {
  const def = POWERUPS[pu.kind]
  const appear = Math.min(1, pu.age * 4)
  const blink = pu.life < 2.5 ? (Math.sin(pu.age * 22) > 0 ? 1 : 0.35) : 1
  const bob = Math.sin(pu.age * 4) * 3
  const r = POWERUP_R * (0.6 + 0.4 * appear) * (1 + Math.sin(pu.age * 6) * 0.05)
  ctx.save()
  ctx.translate(pu.x, pu.y + bob)
  ctx.globalAlpha = appear * blink
  ctx.globalCompositeOperation = 'lighter'
  ctx.drawImage(glowSprite(def.color), -r * 2.6, -r * 2.6, r * 5.2, r * 5.2)
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = 'rgba(20,4,18,0.85)'
  ctx.strokeStyle = def.color
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, TAU)
  ctx.fill()
  ctx.stroke()
  const e = r * 1.5
  ctx.drawImage(emojiSprite(def.icon), -e / 2, -e / 2, e, e)
  ctx.restore()
}

function drawTrail(ctx, p, color) {
  const t = p.trail
  const n = t.length / 2
  if (n < 2) return
  ctx.globalCompositeOperation = 'lighter'
  ctx.fillStyle = color
  for (let i = 0; i < n - 1; i++) {
    const k = i / n
    ctx.globalAlpha = 0.16 * k
    ctx.beginPath()
    ctx.arc(t[i * 2], t[i * 2 + 1], p.r * (0.35 + 0.55 * k), 0, TAU)
    ctx.fill()
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

function drawPlayer(ctx, s, p, color) {
  const fall = p.falling > 0 ? Math.min(1, p.falling / FALL_TIME) : 0
  const r = p.r
  const e = p.effects
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.scale(1 - fall * 0.85, 1 - fall * 0.85)
  ctx.rotate(fall * 5)
  ctx.globalAlpha = 1 - fall * 0.7

  ctx.globalCompositeOperation = 'lighter'
  const gr = r * (2.6 + (e.rush > 0 ? 0.6 : 0))
  ctx.globalAlpha *= 0.55
  ctx.drawImage(glowSprite(e.rush > 0 ? '#ff7a3d' : color), -gr, -gr, gr * 2, gr * 2)
  ctx.globalAlpha = 1 - fall * 0.7
  ctx.globalCompositeOperation = 'source-over'

  // Body
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r)
  g.addColorStop(0, shade(color, 0.6))
  g.addColorStop(0.55, color)
  g.addColorStop(1, shade(color, -0.45))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, TAU)
  ctx.fill()
  if (p.hitFlash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${p.hitFlash * 0.45})`
    ctx.fill()
  }
  if (p.dashT > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'
    ctx.lineWidth = 3
    ctx.stroke()
  }

  // Face: eyes look where you're heading, cheeks blush when you get close.
  const fx = p.fx
  const fy = p.fy
  const px = -fy
  const py = fx
  const ex = fx * r * 0.3
  const ey = fy * r * 0.3
  if (p.blush > 0.02) {
    ctx.fillStyle = `rgba(255,90,140,${p.blush * 0.75})`
    for (const sgn of [-1, 1]) {
      ctx.beginPath()
      ctx.arc(ex - fx * r * 0.28 + px * r * 0.55 * sgn, ey - fy * r * 0.28 + py * r * 0.55 * sgn, r * 0.17, 0, TAU)
      ctx.fill()
    }
  }
  const wobble = e.tipsy > 0 ? Math.sin(s.time * 9) * r * 0.06 : 0
  for (const sgn of [-1, 1]) {
    const x = ex + px * r * 0.3 * sgn
    const y = ey + py * r * 0.3 * sgn
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.arc(x, y, r * 0.18, 0, TAU)
    ctx.fill()
    ctx.fillStyle = '#1a0614'
    ctx.beginPath()
    ctx.arc(x + fx * r * 0.06 + wobble * sgn, y + fy * r * 0.06 - wobble, r * 0.09, 0, TAU)
    ctx.fill()
  }

  // Effects
  if (e.shield > 0) {
    const a = e.shield < 1 ? (Math.sin(s.time * 30) > 0 ? 0.8 : 0.25) : 0.8
    ctx.fillStyle = `rgba(122,215,255,${0.12 * a})`
    ctx.strokeStyle = `rgba(160,230,255,${a})`
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(0, 0, r + 9 + Math.sin(s.time * 8) * 1.5, 0, TAU)
    ctx.fill()
    ctx.stroke()
  }
  if (e.cuffs > 0) {
    ctx.save()
    ctx.rotate(s.time * 1.5)
    ctx.setLineDash([7, 5])
    ctx.lineWidth = 4
    ctx.strokeStyle = 'rgba(215,215,235,0.85)'
    ctx.beginPath()
    ctx.arc(0, 0, r + 6, 0, TAU)
    ctx.stroke()
    ctx.restore()
  }
  if (e.tipsy > 0) {
    ctx.save()
    ctx.rotate(-s.time * 4)
    ctx.lineWidth = 3
    ctx.strokeStyle = 'rgba(200,90,255,0.85)'
    for (let i = 0; i < 3; i++) {
      ctx.beginPath()
      ctx.arc(0, 0, r + 7, (i * TAU) / 3, (i * TAU) / 3 + 0.9)
      ctx.stroke()
    }
    ctx.restore()
  }
  ctx.restore()
}

function drawParticles(ctx, s) {
  for (const q of s.particles) {
    const a = clamp(q.life / q.max, 0, 1)
    if (q.kind === 'heart') {
      ctx.save()
      ctx.translate(q.x, q.y)
      ctx.rotate(q.rot)
      ctx.globalAlpha = a
      ctx.fillStyle = q.color
      ctx.beginPath()
      heartPath(ctx, 0, 0, q.size * (0.6 + 0.4 * a))
      ctx.fill()
      ctx.restore()
    } else {
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = a
      ctx.fillStyle = q.color
      ctx.beginPath()
      ctx.arc(q.x, q.y, q.size * (0.4 + 0.6 * a), 0, TAU)
      ctx.fill()
      ctx.globalCompositeOperation = 'source-over'
    }
  }
  ctx.globalAlpha = 1
}

function drawRings(ctx, s) {
  for (const r of s.rings) {
    const a = clamp(r.life / r.max, 0, 1)
    ctx.strokeStyle = rgba(r.color, a * 0.9)
    ctx.lineWidth = r.width * a + 1
    ctx.beginPath()
    ctx.arc(r.x, r.y, r.r, 0, TAU)
    ctx.stroke()
  }
}

function drawLabels(ctx, s, view) {
  for (const l of s.labels) {
    const a = clamp(l.life / l.max, 0, 1)
    const pop = 1 + Math.max(0, l.life - (l.max - 0.15)) * 3
    ctx.save()
    ctx.translate(l.x, l.y)
    ctx.rotate(seatRotation(view, l.owner))
    ctx.scale(pop, pop)
    ctx.globalAlpha = a
    ctx.font = `italic 700 22px ${DISPLAY_FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineWidth = 5
    ctx.strokeStyle = 'rgba(20,4,18,0.9)'
    ctx.strokeText(l.text, 0, 0)
    ctx.fillStyle = '#ffe3f0'
    ctx.fillText(l.text, 0, 0)
    ctx.restore()
  }
}

function drawNameTags(ctx, s, view, opts) {
  const fade = s.phase === 'countdown' ? 1 : clamp(1 - (s.t - 1) / 0.5, 0, 1)
  s.players.forEach((p, i) => {
    ctx.save()
    ctx.translate(p.x, p.y)
    ctx.rotate(seatRotation(view, i))
    ctx.globalAlpha = fade
    ctx.font = `600 18px system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    ctx.lineWidth = 4
    ctx.strokeStyle = 'rgba(10,2,9,0.9)'
    const label = view.layout === 'portrait' ? `${opts.names[i]} (you)` : opts.names[i]
    ctx.strokeText(label, 0, p.r + 10)
    ctx.fillStyle = opts.colors[i]
    ctx.fillText(label, 0, p.r + 10)
    ctx.restore()
  })
}

function drawControls(ctx, s, view, opts) {
  const { input } = opts
  if (!input) return
  for (let i = 0; i < 2; i++) {
    const color = opts.colors[i]
    const st = input.sticks[i]
    if (st.id !== null) {
      const R = view.stickMax
      ctx.fillStyle = 'rgba(255,255,255,0.06)'
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(st.ox, st.oy, R, 0, TAU)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = rgba(color, 0.6)
      ctx.beginPath()
      ctx.arc(st.ox + st.vx * R, st.oy + st.vy * R, R * 0.42, 0, TAU)
      ctx.fill()
    }

    const b = view.buttons[i]
    const p = s.players[i]
    const cuffed = p.effects.cuffs > 0
    const ready = p.dashCd <= 0 && !cuffed && s.phase === 'fight'
    const r = b.r * (input.pressed[i] ? 0.9 : 1)
    ctx.save()
    ctx.translate(b.x, b.y)
    ctx.rotate(seatRotation(view, i))
    ctx.fillStyle = rgba(color, ready ? 0.38 : 0.12)
    ctx.strokeStyle = rgba(color, ready ? 0.95 : 0.4)
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, TAU)
    ctx.fill()
    ctx.stroke()
    if (p.dashCd > 0 && s.phase === 'fight') {
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.arc(0, 0, r - 5, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - p.dashCd / DASH_COOLDOWN))
      ctx.stroke()
    }
    const e = r * 0.95
    ctx.globalAlpha = ready ? 1 : 0.5
    ctx.drawImage(emojiSprite(cuffed ? '⛓️' : '⚡'), -e / 2, -e / 2, e, e)
    ctx.restore()
  }
}

function fitText(ctx, text, size, maxW, weight = 'italic 700') {
  ctx.font = `${weight} ${size}px ${DISPLAY_FONT}`
  const wpx = ctx.measureText(text).width
  if (wpx > maxW) {
    size = Math.floor((size * maxW) / wpx)
    ctx.font = `${weight} ${size}px ${DISPLAY_FONT}`
  }
  return size
}

function seatText(ctx, view, dy, text, size, alpha) {
  forEachSeat(view, dy, (x, y, rot) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rot)
    ctx.globalAlpha = alpha
    const sz = fitText(ctx, text, size, view.w * 0.86)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineWidth = Math.max(3, sz * 0.08)
    ctx.strokeStyle = 'rgba(255,45,111,0.65)'
    ctx.strokeText(text, 0, 0)
    ctx.fillStyle = '#fff2f7'
    ctx.fillText(text, 0, 0)
    ctx.restore()
  })
}

function drawCallouts(ctx, s, view, opts) {
  const slots = seatSlots(view, opts.showHints)
  if (s.phase === 'countdown') {
    const n = Math.ceil(s.countdown)
    const frac = s.countdown - Math.floor(s.countdown)
    const pop = 1 + frac * frac * 0.35
    seatText(ctx, view, slots.bigDy, String(n), slots.bigSize * pop, 0.4 + 0.6 * frac)
    if (opts.showHints) {
      forEachSeat(view, slots.hintDy, (x, y, rot) => {
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(rot)
        ctx.globalAlpha = 0.85
        ctx.font = `500 ${slots.hintSize}px system-ui, sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'top'
        ctx.fillStyle = '#f6d3e3'
        ctx.fillText('Drag anywhere on your side to move', 0, 0)
        ctx.fillText('Tap ⚡ (or a 2nd finger) to dash', 0, slots.hintSize * 1.35)
        ctx.restore()
      })
    }
  } else if (s.phase === 'fight' && s.t < 0.9) {
    const a = 1 - s.t / 0.9
    seatText(ctx, view, slots.bigDy, opts.goWord || 'Go!', slots.bigSize * 0.7 * (1 + s.t * 0.3), a)
  }
}
