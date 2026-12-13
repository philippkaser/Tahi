// Canvas renderer. A velvet ring under a warm spotlight, inlaid with a cream line.
import { ARENA_R, MIN_ARENA_R, POWERUP_R, FALL_TIME, DASH_COOLDOWN } from './engine.js'
import { POWERUPS } from './powerups.js'
import { strokeIcon } from './icons.js'

const TAU = Math.PI * 2
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const SERIF = '"Bodoni Moda Variable", "Bodoni Moda", Didot, "Bodoni 72", Georgia, serif'
export const SANS = '"Archivo Variable", Archivo, system-ui, -apple-system, sans-serif'
const CREAM = '#f4e9d8'
const INK = '#160708'

// ---------- colour helpers ----------
function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16)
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

const sprites = new Map()
function glowSprite(color) {
  if (!sprites.has(color)) {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, rgba(color, 0.7))
    grad.addColorStop(0.4, rgba(color, 0.22))
    grad.addColorStop(1, rgba(color, 0))
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
    sprites.set(color, c)
  }
  return sprites.get(color)
}

// ---------- layout ----------
/**
 * opts.solo: this phone belongs to one player (`me`); `flip` turns the world so they're at
 * the bottom. Otherwise both players share the phone.
 */
export function computeView(w, h, safe, { solo = false, me = 0, flip = false } = {}) {
  const layout = w >= h ? 'landscape' : 'portrait'
  const radiusPx = layout === 'portrait' ? Math.min(w * 0.45, h * 0.35) : Math.min(h * 0.42, w * 0.3)
  const br = clamp(Math.min(w, h) * 0.1, 32, 46)
  const m = br + 18
  let buttons
  if (solo) {
    buttons = [{ x: w - m - safe.right, y: h - m - safe.bottom, r: br, player: me }]
  } else if (layout === 'portrait') {
    buttons = [
      { x: w - m - safe.right, y: h - m - safe.bottom, r: br, player: 0 },
      { x: m + safe.left, y: m + safe.top, r: br, player: 1 },
    ]
  } else {
    buttons = [
      { x: m + safe.left, y: h - m - safe.bottom, r: br, player: 0 },
      { x: w - m - safe.right, y: h - m - safe.bottom, r: br, player: 1 },
    ]
  }
  return {
    w,
    h,
    layout,
    solo,
    me,
    flip,
    scale: radiusPx / ARENA_R,
    cx: w / 2,
    cy: h / 2,
    buttons,
    stickMax: clamp(Math.min(w, h) * 0.13, 40, 70),
  }
}

/** Rotation that makes text upright for whoever reads it. */
function textRotation(view, owner) {
  if (view.solo) return view.flip ? Math.PI : 0
  return view.layout === 'portrait' && owner === 1 ? Math.PI : 0
}

function heartPulse(s) {
  const frac = s.beat - Math.floor(s.beat)
  const since = (frac * 60) / s.bpm
  const env = (x) => (x < 0 ? 0 : Math.exp(-x * 9))
  return clamp(env(since) + 0.6 * env(since - 0.19), 0, 1)
}

// ---------- main ----------
/** opts: { dpr, input, colors, names, word, showHints } */
export function render(ctx, s, fx, view, opts) {
  const { scale, cx, cy } = view
  const pulse = heartPulse(s)
  const squeeze = clamp(1 - (s.arenaR - MIN_ARENA_R) / (ARENA_R - MIN_ARENA_R), 0, 1)

  ctx.setTransform(opts.dpr, 0, 0, opts.dpr, 0, 0)
  drawRoom(ctx, s, view, pulse, squeeze)

  const shake = fx?.shake ?? 0
  ctx.save()
  ctx.translate(cx + (Math.random() - 0.5) * shake, cy + (Math.random() - 0.5) * shake)
  ctx.scale(scale, scale)
  if (view.flip) ctx.rotate(Math.PI)
  drawFloor(ctx, s, view, pulse, squeeze)
  for (const pu of s.powerups) drawPowerup(ctx, pu, view)
  if (fx) s.players.forEach((p, i) => drawTrail(ctx, fx.trails[i], p, opts.colors[i]))
  s.players.forEach((p, i) => drawPlayer(ctx, p, opts.colors[i], view, fx?.time ?? 0))
  if (fx) {
    drawParticles(ctx, fx)
    drawRings(ctx, fx)
    drawLabels(ctx, fx, view)
  }
  if (s.phase === 'countdown' || (s.phase === 'fight' && s.t < 1.5)) drawNameTags(ctx, s, view, opts)
  ctx.restore()

  drawControls(ctx, s, view, opts)
  drawCallouts(ctx, s, view, opts)
}

function drawRoom(ctx, s, view, pulse, squeeze) {
  const { w, h, cx, cy } = view
  const R = view.scale * ARENA_R
  ctx.fillStyle = '#100506'
  ctx.fillRect(0, 0, w, h)

  // A warm pool of light on the ring; it breathes with the heartbeat.
  const g = ctx.createRadialGradient(cx, cy - R * 0.2, R * 0.1, cx, cy, R * 1.9)
  g.addColorStop(0, `rgba(255,214,170,${0.1 + s.heat * 0.05 + pulse * 0.035})`)
  g.addColorStop(0.45, `rgba(170,50,45,${0.07 + s.heat * 0.06})`)
  g.addColorStop(1, 'rgba(16,5,6,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)

  const edge = (0.05 + s.heat * 0.06 + squeeze * 0.32) * (0.5 + pulse * 0.5)
  const v = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.45, cx, cy, Math.max(w, h) * 0.78)
  v.addColorStop(0, 'rgba(190,30,30,0)')
  v.addColorStop(1, `rgba(190,30,30,${edge})`)
  ctx.fillStyle = v
  ctx.fillRect(0, 0, w, h)
}

function drawFloor(ctx, s, view, pulse, squeeze) {
  const R = s.arenaR
  if (R < ARENA_R - 1) {
    ctx.setLineDash([1.5, 9])
    ctx.lineCap = 'round'
    ctx.lineWidth = 2.5
    ctx.strokeStyle = 'rgba(244,233,216,0.22)'
    ctx.beginPath()
    ctx.arc(0, 0, ARENA_R, 0, TAU)
    ctx.stroke()
    ctx.setLineDash([])
  }

  // Shadow the ring casts on the floor.
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  ctx.beginPath()
  ctx.arc(0, 10, R + 6, 0, TAU)
  ctx.fill()

  const g = ctx.createRadialGradient(0, -R * 0.3, R * 0.05, 0, 0, R)
  g.addColorStop(0, '#521a1e')
  g.addColorStop(0.6, '#3a1214')
  g.addColorStop(1, '#260a0c')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, R, 0, TAU)
  ctx.fill()

  ctx.lineWidth = 1
  ctx.strokeStyle = 'rgba(244,233,216,0.06)'
  ctx.beginPath()
  ctx.arc(0, 0, R * 0.5, 0, TAU)
  ctx.stroke()

  // Stamped wordmark in the middle of the ring.
  ctx.save()
  ctx.rotate(textRotation(view, 0))
  ctx.fillStyle = `rgba(244,233,216,${0.055 + pulse * 0.035})`
  ctx.font = `italic 600 ${Math.round(R * 0.3)}px ${SERIF}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('Tahi', 0, 0)
  ctx.restore()

  const danger = squeeze > 0.02
  const rim = danger ? '#ec4b3c' : '#efe2cc'
  const k = danger ? 0.55 + 0.45 * pulse : 1
  ctx.strokeStyle = rgba(rim, 0.9 * k)
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(0, 0, R, 0, TAU)
  ctx.stroke()
  ctx.strokeStyle = rgba(rim, 0.28 * k)
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(0, 0, Math.max(1, R - 9), 0, TAU)
  ctx.stroke()
}

function drawPowerup(ctx, pu, view) {
  const def = POWERUPS[pu.kind]
  const appear = Math.min(1, pu.age * 4)
  const blink = pu.life < 2.5 ? (Math.sin(pu.age * 22) > 0 ? 1 : 0.35) : 1
  const bob = Math.sin(pu.age * 4) * 2.5
  const r = POWERUP_R * (0.6 + 0.4 * appear)
  ctx.save()
  ctx.translate(pu.x, pu.y + bob)
  ctx.globalAlpha = appear * blink
  ctx.globalCompositeOperation = 'lighter'
  ctx.drawImage(glowSprite(def.color), -r * 2.4, -r * 2.4, r * 4.8, r * 4.8)
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = '#1a0708'
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = def.color
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.strokeStyle = rgba(def.color, 0.3)
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(0, 0, r + 4 + Math.sin(pu.age * 5) * 1.2, 0, TAU)
  ctx.stroke()
  ctx.rotate(textRotation(view, 0))
  strokeIcon(ctx, pu.kind, r * 1.25, def.color, 1.8)
  ctx.restore()
}

function drawTrail(ctx, t, p, color) {
  const n = t.length / 2
  if (n < 2 || p.falling > 0) return
  ctx.fillStyle = color
  for (let i = 0; i < n - 1; i++) {
    const k = i / n
    ctx.globalAlpha = 0.1 * k
    ctx.beginPath()
    ctx.arc(t[i * 2], t[i * 2 + 1], p.r * (0.4 + 0.5 * k), 0, TAU)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

function drawPlayer(ctx, p, color, view, time) {
  const fall = p.falling > 0 ? Math.min(1, p.falling / FALL_TIME) : 0
  const r = p.r
  const e = p.effects
  const light = view.flip ? -1 : 1 // keep the spotlight coming from the top of the screen
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.scale(1 - fall * 0.85, 1 - fall * 0.85)
  ctx.rotate(fall * 5)
  ctx.globalAlpha = 1 - fall * 0.7

  ctx.fillStyle = 'rgba(0,0,0,0.38)'
  ctx.beginPath()
  ctx.ellipse(r * 0.15 * light, r * 0.32 * light, r * 1.02, r * 0.92, 0, 0, TAU)
  ctx.fill()

  ctx.globalCompositeOperation = 'lighter'
  const gr = r * 2.2
  ctx.globalAlpha *= 0.22
  ctx.drawImage(glowSprite(e.rush > 0 ? '#f0873c' : color), -gr, -gr, gr * 2, gr * 2)
  ctx.globalAlpha = 1 - fall * 0.7
  ctx.globalCompositeOperation = 'source-over'

  const g = ctx.createRadialGradient(-r * 0.35 * light, -r * 0.42 * light, r * 0.08, 0, 0, r)
  g.addColorStop(0, shade(color, 0.5))
  g.addColorStop(0.5, color)
  g.addColorStop(1, shade(color, -0.38))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, TAU)
  ctx.fill()
  if (p.hitFlash > 0) {
    ctx.fillStyle = `rgba(255,246,234,${p.hitFlash * 0.4})`
    ctx.fill()
  }
  if (p.dashT > 0 || e.rush > 0) {
    ctx.strokeStyle = e.rush > 0 ? 'rgba(240,135,60,0.85)' : 'rgba(255,246,234,0.85)'
    ctx.lineWidth = 2
    ctx.stroke()
  }

  // Face: eyes look where you're heading; cheeks flush when you get close.
  const { fx, fy } = p
  const px = -fy
  const py = fx
  const ex = fx * r * 0.3
  const ey = fy * r * 0.3
  if (p.blush > 0.02) {
    ctx.fillStyle = `rgba(255,128,138,${p.blush * 0.7})`
    for (const sgn of [-1, 1]) {
      ctx.beginPath()
      ctx.ellipse(
        ex - fx * r * 0.3 + px * r * 0.55 * sgn,
        ey - fy * r * 0.3 + py * r * 0.55 * sgn,
        r * 0.18,
        r * 0.12,
        Math.atan2(fy, fx) + Math.PI / 2,
        0,
        TAU,
      )
      ctx.fill()
    }
  }
  const wobble = e.tipsy > 0 ? Math.sin(time * 9) * r * 0.06 : 0
  for (const sgn of [-1, 1]) {
    const x = ex + px * r * 0.3 * sgn
    const y = ey + py * r * 0.3 * sgn
    ctx.fillStyle = '#fbf4ea'
    ctx.beginPath()
    ctx.arc(x, y, r * 0.17, 0, TAU)
    ctx.fill()
    ctx.fillStyle = INK
    ctx.beginPath()
    ctx.arc(x + fx * r * 0.06 + wobble * sgn, y + fy * r * 0.06 - wobble, r * 0.085, 0, TAU)
    ctx.fill()
  }

  if (e.shield > 0) {
    const a = e.shield < 1 ? (Math.sin(time * 30) > 0 ? 0.9 : 0.25) : 0.9
    ctx.strokeStyle = `rgba(190,228,240,${a})`
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(0, 0, r + 8, 0, TAU)
    ctx.stroke()
    ctx.strokeStyle = `rgba(190,228,240,${a * 0.35})`
    ctx.beginPath()
    ctx.arc(0, 0, r + 13 + Math.sin(time * 6) * 1.5, 0, TAU)
    ctx.stroke()
  }
  if (e.cuffs > 0) {
    ctx.save()
    ctx.rotate(time * 1.2)
    ctx.strokeStyle = 'rgba(214,206,196,0.9)'
    ctx.lineWidth = 1.6
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU
      ctx.beginPath()
      ctx.ellipse(Math.cos(a) * (r + 7), Math.sin(a) * (r + 7), 4.2, 2.4, a + (i % 2 ? Math.PI / 2 : 0), 0, TAU)
      ctx.stroke()
    }
    ctx.restore()
  }
  if (e.tipsy > 0) {
    ctx.save()
    ctx.rotate(-time * 3.5)
    ctx.strokeStyle = 'rgba(181,146,242,0.85)'
    ctx.lineWidth = 1.6
    ctx.setLineDash([3, 6])
    ctx.beginPath()
    ctx.arc(0, 0, r + 7 + Math.sin(time * 7) * 2, 0, TAU)
    ctx.stroke()
    ctx.restore()
  }
  ctx.restore()
}

function drawParticles(ctx, fx) {
  for (const q of fx.particles) {
    const a = clamp(q.life / q.max, 0, 1)
    if (q.kind === 'petal') {
      ctx.save()
      ctx.translate(q.x, q.y)
      ctx.rotate(q.rot)
      ctx.globalAlpha = a
      ctx.fillStyle = q.color
      ctx.beginPath()
      ctx.ellipse(0, 0, q.size * 0.55, q.size * 0.3 * (0.6 + 0.4 * Math.abs(Math.sin(q.rot * 2))), 0, 0, TAU)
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

function drawRings(ctx, fx) {
  for (const r of fx.rings) {
    const a = clamp(r.life / r.max, 0, 1)
    ctx.strokeStyle = rgba(r.color, a * 0.85)
    ctx.lineWidth = r.width * a + 1
    ctx.beginPath()
    ctx.arc(r.x, r.y, r.r, 0, TAU)
    ctx.stroke()
  }
}

function drawLabels(ctx, fx, view) {
  for (const l of fx.labels) {
    const a = clamp(l.life / l.max, 0, 1)
    const pop = 1 + Math.max(0, l.life - (l.max - 0.15)) * 3
    ctx.save()
    ctx.translate(l.x, l.y)
    ctx.rotate(textRotation(view, l.owner))
    ctx.scale(pop, pop)
    ctx.globalAlpha = a
    ctx.font = `italic 600 21px ${SERIF}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineWidth = 5
    ctx.lineJoin = 'round'
    ctx.strokeStyle = 'rgba(16,5,6,0.9)'
    ctx.strokeText(l.text, 0, 0)
    ctx.fillStyle = CREAM
    ctx.fillText(l.text, 0, 0)
    ctx.restore()
  }
}

function drawNameTags(ctx, s, view, opts) {
  const fade = s.phase === 'countdown' ? 1 : clamp(1 - (s.t - 1) / 0.5, 0, 1)
  s.players.forEach((p, i) => {
    const rot = textRotation(view, i)
    const dir = rot === 0 ? 1 : -1 // put the tag on the side of the orb nearest its reader
    ctx.save()
    ctx.translate(p.x, p.y + dir * (p.r + 22))
    ctx.rotate(rot)
    ctx.globalAlpha = fade
    ctx.font = `600 15px ${SANS}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineWidth = 4
    ctx.lineJoin = 'round'
    ctx.strokeStyle = 'rgba(16,5,6,0.9)'
    const label = view.solo && i === view.me ? 'You' : opts.names[i]
    ctx.strokeText(label, 0, 0)
    ctx.fillStyle = opts.colors[i]
    ctx.fillText(label, 0, 0)
    ctx.restore()
  })
}

function drawControls(ctx, s, view, opts) {
  const { input } = opts
  if (!input) return
  const players = view.solo ? [view.me] : [0, 1]
  for (const i of players) {
    const st = input.sticks[i]
    if (st.id === null) continue
    const R = view.stickMax
    ctx.strokeStyle = 'rgba(244,233,216,0.22)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(st.ox, st.oy, R, 0, TAU)
    ctx.stroke()
    ctx.fillStyle = rgba(opts.colors[i], 0.45)
    ctx.beginPath()
    ctx.arc(st.ox + st.vx * R, st.oy + st.vy * R, R * 0.4, 0, TAU)
    ctx.fill()
    ctx.strokeStyle = 'rgba(244,233,216,0.5)'
    ctx.stroke()
  }

  for (const b of view.buttons) {
    const i = b.player
    const color = opts.colors[i]
    const p = s.players[i]
    const cuffed = p.effects.cuffs > 0
    const ready = p.dashCd <= 0 && !cuffed && s.phase === 'fight'
    const r = b.r * (input.pressed[i] ? 0.92 : 1)
    ctx.save()
    ctx.translate(b.x, b.y)
    ctx.rotate(view.solo ? 0 : textRotation(view, i))
    ctx.fillStyle = 'rgba(22,7,8,0.72)'
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, TAU)
    ctx.fill()
    if (ready) {
      ctx.fillStyle = rgba(color, 0.22)
      ctx.fill()
    }
    ctx.strokeStyle = rgba(color, ready ? 1 : 0.35)
    ctx.lineWidth = 2
    ctx.stroke()
    if (p.dashCd > 0 && s.phase === 'fight') {
      ctx.strokeStyle = 'rgba(244,233,216,0.8)'
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.arc(0, 0, r - 6, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - p.dashCd / DASH_COOLDOWN))
      ctx.stroke()
    }
    strokeIcon(ctx, cuffed ? 'cuffs' : 'dash', r * 0.95, ready ? CREAM : 'rgba(244,233,216,0.45)', 1.8)
    ctx.restore()
  }
}

// ---------- seat text (countdown, hints) ----------
function seatSlots(view, withHints) {
  const R = view.scale * ARENA_R
  const base = Math.min(view.w, view.h)
  const hintSize = Math.round(clamp(base * 0.036, 13, 16))
  if (view.solo) {
    // One reader: the count sits in the middle of the ring, the hint under it.
    const below = view.layout === 'portrait' ? R + 14 : Math.max(-view.cy + 12, -R - hintSize * 3.2)
    return { hintDy: below, bigDy: 0, bigSize: Math.min(R * 0.44, base * 0.24), hintSize }
  }
  if (view.layout !== 'portrait') {
    return { hintDy: Math.max(-view.cy + 12, -R - hintSize * 3.2), bigDy: 0, bigSize: base * 0.2, hintSize }
  }
  const space = view.h / 2 - R
  const hud = 70
  const top = withHints ? 14 + hintSize * 2.7 : 8
  const bigSize = clamp(Math.min(base * 0.2, space - top - hud), 28, base * 0.2)
  return { hintDy: R + 14, bigDy: R + top + bigSize * 0.55, bigSize, hintSize }
}

function forEachSeat(view, dy, cb) {
  if (view.layout === 'portrait' && !view.solo) {
    cb(view.cx, view.cy + dy, 0)
    cb(view.cx, view.cy - dy, Math.PI)
  } else {
    cb(view.cx, view.cy + dy, 0)
  }
}

function fitFont(ctx, text, size, maxW, style) {
  ctx.font = `${style} ${size}px ${SERIF}`
  const wpx = ctx.measureText(text).width
  if (wpx > maxW) ctx.font = `${style} ${Math.floor((size * maxW) / wpx)}px ${SERIF}`
}

function seatText(ctx, view, dy, text, size, alpha, style) {
  forEachSeat(view, dy, (x, y, rot) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rot)
    ctx.globalAlpha = alpha
    fitFont(ctx, text, size, view.w * 0.86, style)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = CREAM
    ctx.fillText(text, 0, 0)
    ctx.restore()
  })
}

function drawCallouts(ctx, s, view, opts) {
  const slots = seatSlots(view, opts.showHints)
  if (s.phase === 'countdown') {
    const n = Math.ceil(s.countdown)
    const frac = s.countdown - Math.floor(s.countdown)
    const pop = 1 + frac * frac * 0.25
    seatText(ctx, view, slots.bigDy, String(n), slots.bigSize * pop, 0.35 + 0.65 * frac, '600')
    if (opts.showHints) {
      const lines = view.solo
        ? ['Drag anywhere to move.', 'Tap the button — or a second finger — to dash.']
        : ['Drag anywhere on your side to move.', 'Tap your button — or a second finger — to dash.']
      forEachSeat(view, slots.hintDy, (x, y, rot) => {
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(rot)
        ctx.globalAlpha = 0.8
        ctx.font = `500 ${slots.hintSize}px ${SANS}`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'top'
        ctx.fillStyle = CREAM
        ctx.fillText(lines[0], 0, 0)
        ctx.fillText(lines[1], 0, slots.hintSize * 1.4)
        ctx.restore()
      })
    }
  } else if (s.phase === 'fight' && s.t < 0.9) {
    const a = 1 - s.t / 0.9
    seatText(ctx, view, slots.bigDy, opts.word || 'Go', slots.bigSize * 0.62 * (1 + s.t * 0.25), a, 'italic 600')
  }
}
