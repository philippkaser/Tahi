// Touch + keyboard input.
//  shared (one phone): each player gets half the screen and their own dash button.
//  solo (own phone):   the whole screen is your joystick; one dash button.
// A second finger tapped on your area also dashes.
// Keyboard: Player 1 WASD + Space/F, Player 2 arrows + Enter/L (solo: either set).

const DEAD_ZONE = 0.12

const KEYS = [
  { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], dash: ['Space', 'KeyF', 'ShiftLeft'] },
  {
    up: ['ArrowUp'],
    down: ['ArrowDown'],
    left: ['ArrowLeft'],
    right: ['ArrowRight'],
    dash: ['Enter', 'KeyL', 'ShiftRight', 'Slash'],
  },
]

const makeStick = () => ({ id: null, ox: 0, oy: 0, vx: 0, vy: 0 })

/** Which player a touch belongs to. */
function seatAt(view, x, y) {
  if (view.solo) return view.me
  return view.layout === 'portrait' ? (y >= view.h / 2 ? 0 : 1) : x < view.w / 2 ? 0 : 1
}

export function createInput(el, getView) {
  const sticks = [makeStick(), makeStick()]
  const pressed = [false, false]
  const dashQueued = [false, false]
  const pointers = new Map()
  const keys = new Set()

  const local = (e) => {
    const r = el.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  function onDown(e) {
    e.preventDefault()
    const view = getView()
    if (!view) return
    const { x, y } = local(e)
    try {
      el.setPointerCapture(e.pointerId)
    } catch {
      /* not all pointers can be captured */
    }

    for (const b of view.buttons) {
      if (Math.hypot(x - b.x, y - b.y) < b.r * 1.35) {
        dashQueued[b.player] = true
        pressed[b.player] = true
        pointers.set(e.pointerId, { player: b.player, kind: 'button' })
        return
      }
    }

    const player = seatAt(view, x, y)
    const st = sticks[player]
    if (st.id !== null) {
      dashQueued[player] = true // second finger: dash
      pointers.set(e.pointerId, { player, kind: 'tap' })
      return
    }
    st.id = e.pointerId
    st.ox = x
    st.oy = y
    st.vx = st.vy = 0
    pointers.set(e.pointerId, { player, kind: 'stick' })
  }

  function onMove(e) {
    const info = pointers.get(e.pointerId)
    if (!info || info.kind !== 'stick') return
    e.preventDefault()
    const view = getView()
    const st = sticks[info.player]
    const { x, y } = local(e)
    const max = view.stickMax
    let dx = x - st.ox
    let dy = y - st.oy
    const d = Math.hypot(dx, dy)
    if (d > max) {
      // The stick follows your finger, so you never run out of room.
      st.ox = x - (dx / d) * max
      st.oy = y - (dy / d) * max
      dx = (dx / d) * max
      dy = (dy / d) * max
    }
    st.vx = dx / max
    st.vy = dy / max
  }

  function onUp(e) {
    const info = pointers.get(e.pointerId)
    if (!info) return
    pointers.delete(e.pointerId)
    if (info.kind === 'stick') {
      const st = sticks[info.player]
      st.id = null
      st.vx = st.vy = 0
    } else if (info.kind === 'button') {
      pressed[info.player] = false
    }
  }

  function keyOwner(code) {
    for (let i = 0; i < 2; i++) {
      const k = KEYS[i]
      if ([...k.up, ...k.down, ...k.left, ...k.right, ...k.dash].includes(code)) return i
    }
    return -1
  }

  function onKeyDown(e) {
    if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) return
    const i = keyOwner(e.code)
    if (i < 0) return
    e.preventDefault()
    const view = getView()
    const player = view?.solo ? view.me : i
    if (KEYS[i].dash.includes(e.code) && !e.repeat) dashQueued[player] = true
    keys.add(e.code)
  }
  const onKeyUp = (e) => keys.delete(e.code)
  const onBlur = () => keys.clear()
  const stopGesture = (e) => e.preventDefault()

  el.addEventListener('pointerdown', onDown)
  el.addEventListener('pointermove', onMove)
  el.addEventListener('pointerup', onUp)
  el.addEventListener('pointercancel', onUp)
  el.addEventListener('lostpointercapture', onUp)
  el.addEventListener('contextmenu', stopGesture)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', onBlur)
  document.addEventListener('gesturestart', stopGesture)

  const held = (codes) => codes.some((c) => keys.has(c))
  const axis = (k) => ({
    x: (held(k.right) ? 1 : 0) - (held(k.left) ? 1 : 0),
    y: (held(k.down) ? 1 : 0) - (held(k.up) ? 1 : 0),
  })

  return {
    sticks,
    pressed,
    /**
     * Inputs for both players in world space; consumes queued dashes.
     * In solo mode only the local player's slot is filled; a flipped view is turned back.
     */
    read() {
      const view = getView()
      const out = [0, 1].map((i) => {
        let { x, y } = view?.solo ? { x: 0, y: 0 } : axis(KEYS[i])
        const st = sticks[i]
        if (st.id !== null && Math.hypot(st.vx, st.vy) > DEAD_ZONE) {
          x += st.vx
          y += st.vy
        }
        const dash = dashQueued[i]
        dashQueued[i] = false
        return { x, y, dash }
      })
      if (view?.solo) {
        const me = out[view.me]
        for (const k of KEYS) {
          const a = axis(k)
          me.x += a.x
          me.y += a.y
        }
        if (view.flip) {
          me.x = -me.x
          me.y = -me.y
        }
      }
      return out
    },
    destroy() {
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onUp)
      el.removeEventListener('lostpointercapture', onUp)
      el.removeEventListener('contextmenu', stopGesture)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      document.removeEventListener('gesturestart', stopGesture)
    },
  }
}
