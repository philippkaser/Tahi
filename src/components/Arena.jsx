import { useEffect, useRef } from 'react'
import {
  blendSnapshots,
  createRound,
  decodeSnapshot,
  encodeSnapshot,
  step,
} from '../game/engine.js'
import { computeView, render } from '../game/render.js'
import { createInput } from '../game/input.js'
import { createFx, fxEvent, fxUpdate } from '../game/fx.js'
import { sfx, haptic } from '../game/audio.js'

const STEP = 1 / 120 // physics tick
const SNAP_EVERY = 1000 / 30 // host → guest updates per second
const INTERP_DELAY = 100 // ms the guest draws behind the host, to smooth out the network

let safeProbe = null
function readSafeArea() {
  if (!safeProbe) {
    safeProbe = document.createElement('div')
    safeProbe.style.cssText =
      'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;' +
      'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'
    document.body.appendChild(safeProbe)
  }
  const cs = getComputedStyle(safeProbe)
  return {
    top: parseFloat(cs.paddingTop) || 0,
    right: parseFloat(cs.paddingRight) || 0,
    bottom: parseFloat(cs.paddingBottom) || 0,
    left: parseFloat(cs.paddingLeft) || 0,
  }
}

const clampUnit = (v) => (Number.isFinite(v) ? Math.max(-1.5, Math.min(1.5, v)) : 0)
const q2 = (v) => Math.round(v * 100) / 100

/**
 * One round. Remount (change `key`) for the next.
 *  mode 'local': both players on this phone, simulation runs here.
 *  mode 'host':  simulation runs here; the guest's input arrives over the room.
 *  mode 'guest': draws what the host sends; sends this phone's input back.
 */
export default function Arena({ mode, me, room, round, heat, colors, names, word, showHints, paused, prefs, onRoundEnd }) {
  const wrapRef = useRef(null)
  const canvasRef = useRef(null)
  const live = useRef({})
  live.current = { paused, onRoundEnd, colors, names, word, showHints, prefs }

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    const ctx = canvas.getContext('2d')
    const solo = mode !== 'local'
    let view = null
    let dpr = 1

    const resize = () => {
      const r = wrap.getBoundingClientRect()
      dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.round(r.width * dpr)
      canvas.height = Math.round(r.height * dpr)
      view = computeView(r.width, r.height, readSafeArea(), { solo, me, flip: solo && me === 1 })
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(wrap)

    const input = createInput(canvas, () => view)
    const fx = createFx()
    const unsubs = []
    let raf = 0
    let last = performance.now()

    const buzz = (p) => live.current.prefs?.vibration && haptic(p)
    const mine = (player) => mode === 'local' || player === me
    const feel = (e, heatNow) => {
      switch (e.type) {
        case 'count':
          return sfx.count()
        case 'go':
          sfx.go()
          return buzz(30)
        case 'bump':
          sfx.bump(e.power)
          return buzz(Math.round(15 + e.power * 45))
        case 'dash':
          return sfx.dash()
        case 'pickup':
          sfx.pickup(e.kind)
          return mine(e.target) && buzz(20)
        case 'spawn':
          return sfx.spawn()
        case 'denied':
          return mine(e.player) && sfx.denied()
        case 'fall':
          sfx.fall()
          return buzz(mine(e.player) ? [60, 40, 160] : 40)
        case 'roundOver':
          return sfx.roundOver(e.winner === 'draw')
        case 'heartbeat':
          return sfx.heartbeat(heatNow)
      }
    }
    const opts = () => {
      const o = live.current
      return { dpr, input, colors: o.colors, names: o.names, word: o.word, showHints: o.showHints }
    }

    if (mode === 'guest') {
      // ---- guest: draw the host's snapshots, slightly in the past, blended for smoothness ----
      const buffer = []
      let offset = null // host clock minus ours (smallest observed delay)
      let display = createRound({ layout: 'portrait', heat })
      let beat = 0
      let dashes = 0
      let lastSent = 0

      unsubs.push(
        room.on('msg', (d) => {
          if (d?.k !== 'snap' || d.r !== round) return
          const now = performance.now()
          const o = d.ht - now
          offset = offset === null ? o : Math.max(o, offset - 1)
          buffer.push({ ht: d.ht, s: decodeSnapshot(d.s) })
          if (buffer.length > 40) buffer.shift()
          for (const e of d.e ?? []) {
            fxEvent(fx, e)
            feel(e, display.heat)
          }
        }),
      )

      const frame = (now) => {
        raf = requestAnimationFrame(frame)
        const dt = Math.min(0.1, (now - last) / 1000)
        last = now

        const mineIn = input.read()[me]
        if (mineIn.dash) dashes += 1
        if (now - lastSent > SNAP_EVERY || mineIn.dash) {
          room.send({ k: 'in', r: round, x: q2(mineIn.x), y: q2(mineIn.y), d: dashes })
          lastSent = now
        }

        if (buffer.length) {
          const target = now + offset - INTERP_DELAY
          let i = buffer.length - 1
          while (i >= 0 && buffer[i].ht > target) i--
          let s
          if (i < 0) s = buffer[0].s
          else if (i === buffer.length - 1) s = buffer[i].s
          else {
            const a = buffer[i]
            const b = buffer[i + 1]
            s = blendSnapshots(a.s, b.s, (target - a.ht) / (b.ht - a.ht))
          }
          if (Math.abs(s.beat - beat) > 0.6) beat = s.beat
          const before = Math.floor(beat)
          beat += (dt * s.bpm) / 60
          if (Math.floor(beat) !== before && !live.current.paused) sfx.heartbeat(s.heat)
          display = { ...s, beat }
        }
        fxUpdate(fx, dt, display)
        render(ctx, display, fx, view, opts())
      }
      raf = requestAnimationFrame(frame)
    } else {
      // ---- local or host: run the simulation ----
      const state = createRound({ layout: mode === 'local' ? view.layout : 'portrait', heat })
      const remote = { x: 0, y: 0, d: 0, seen: 0 }
      const pendingDash = [false, false]
      let acc = 0
      let reported = false
      let lastSnap = 0
      let outbox = []

      if (mode === 'host') {
        unsubs.push(
          room.on('msg', (d) => {
            if (d?.k !== 'in' || d.r !== round) return
            remote.x = clampUnit(d.x)
            remote.y = clampUnit(d.y)
            if (Number.isFinite(d.d)) remote.d = d.d
          }),
        )
      }

      const frame = (now) => {
        raf = requestAnimationFrame(frame)
        const dt = Math.min(0.1, (now - last) / 1000)
        last = now
        const o = live.current

        const inputs = input.read()
        if (mode === 'host') {
          inputs[1] = { x: remote.x, y: remote.y, dash: remote.d > remote.seen }
          remote.seen = remote.d
        }
        if (!o.paused) {
          pendingDash[0] ||= inputs[0].dash
          pendingDash[1] ||= inputs[1].dash
          acc += dt
          while (acc >= STEP) {
            inputs[0].dash = pendingDash[0]
            inputs[1].dash = pendingDash[1]
            pendingDash[0] = pendingDash[1] = false
            step(state, inputs, STEP)
            acc -= STEP
          }
          for (const e of state.events) {
            fxEvent(fx, e)
            feel(e, state.heat)
            if (mode === 'host' && e.type !== 'heartbeat') outbox.push(e)
          }
          state.events.length = 0
          if (mode === 'host' && now - lastSnap >= SNAP_EVERY) {
            room.send({ k: 'snap', r: round, ht: now, s: encodeSnapshot(state), e: outbox })
            outbox = []
            lastSnap = now
          }
          if (state.phase === 'over' && state.overT > 1.1 && !reported) {
            reported = true
            o.onRoundEnd?.(state.winner)
          }
        }
        fxUpdate(fx, o.paused ? 0 : dt, state)
        render(ctx, state, fx, view, opts())
      }
      raf = requestAnimationFrame(frame)
    }

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      input.destroy()
      unsubs.forEach((off) => off())
    }
    // One round per mount; later prop changes are read through `live`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="arena" ref={wrapRef}>
      <canvas ref={canvasRef} />
    </div>
  )
}
