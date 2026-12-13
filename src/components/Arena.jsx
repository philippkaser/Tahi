import { useEffect, useRef } from 'react'
import { createRound, step } from '../game/engine.js'
import { computeView, render } from '../game/render.js'
import { createInput } from '../game/input.js'
import { sfx, haptic } from '../game/audio.js'

const STEP = 1 / 120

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

/** One round. Remount (change `key`) to start the next. */
export default function Arena({ heat, colors, names, goWord, showHints, paused, vibration, onRoundEnd }) {
  const wrapRef = useRef(null)
  const canvasRef = useRef(null)
  const live = useRef({})
  live.current = { paused, onRoundEnd, colors, names, goWord, showHints, vibration }

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    let view = null
    let dpr = 1

    const resize = () => {
      const r = wrapRef.current.getBoundingClientRect()
      dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.round(r.width * dpr)
      canvas.height = Math.round(r.height * dpr)
      view = computeView(r.width, r.height, readSafeArea())
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(wrapRef.current)

    const input = createInput(canvas, () => view)
    const state = createRound({ layout: view.layout, heat })
    const pendingDash = [false, false]
    let acc = 0
    let last = performance.now()
    let reported = false
    let raf = 0

    const buzz = (p) => live.current.vibration && haptic(p)
    const handle = (e) => {
      switch (e.type) {
        case 'count':
          sfx.count()
          break
        case 'go':
          sfx.go()
          buzz(30)
          break
        case 'bump':
          sfx.bump(e.power)
          buzz(Math.round(15 + e.power * 45))
          break
        case 'dash':
          sfx.dash()
          break
        case 'pickup':
          sfx.pickup(e.kind)
          buzz(20)
          break
        case 'spawn':
          sfx.spawn()
          break
        case 'denied':
          sfx.denied()
          break
        case 'fall':
          sfx.fall()
          buzz([60, 40, 140])
          break
        case 'roundOver':
          sfx.roundOver(e.winner === 'draw')
          break
        case 'heartbeat':
          sfx.heartbeat(state.heat)
          break
      }
    }

    const frame = (now) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const o = live.current

      const inputs = input.read()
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
        for (const e of state.events) handle(e)
        state.events.length = 0
        if (state.phase === 'over' && state.overT > 1.1 && !reported) {
          reported = true
          o.onRoundEnd?.(state.winner)
        }
      }

      render(ctx, state, view, {
        dpr,
        input,
        colors: o.colors,
        names: o.names,
        goWord: o.goWord,
        showHints: o.showHints,
      })
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      input.destroy()
    }
    // The round is created once per mount; later prop changes are read through `live`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="arena" ref={wrapRef}>
      <canvas ref={canvasRef} />
    </div>
  )
}
