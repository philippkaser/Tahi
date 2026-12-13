import { useEffect, useState } from 'react'

/** useState that survives reloads (localStorage). Objects are merged over the initial value. */
export function usePersistent(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(key)
      if (raw == null) return initial
      const parsed = JSON.parse(raw)
      return initial && typeof initial === 'object' && !Array.isArray(initial) ? { ...initial, ...parsed } : parsed
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* private mode */
    }
  }, [key, value])
  return [value, setValue]
}

const currentLayout = () => (window.innerWidth >= window.innerHeight ? 'landscape' : 'portrait')

/** 'portrait' (players face each other across the phone) or 'landscape' (side by side). */
export function useLayout() {
  const [layout, setLayout] = useState(currentLayout)
  useEffect(() => {
    const onResize = () => setLayout(currentLayout())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return layout
}

/** Keep the screen awake while playing (where supported). */
export function useWakeLock() {
  useEffect(() => {
    let lock = null
    let cancelled = false
    const request = async () => {
      try {
        const l = await navigator.wakeLock?.request('screen')
        if (cancelled) l?.release()
        else lock = l
      } catch {
        /* unsupported or denied */
      }
    }
    request()
    const onVisible = () => document.visibilityState === 'visible' && request()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
      lock?.release?.().catch?.(() => {})
    }
  }, [])
}

export function enterFullscreen() {
  try {
    if (!window.matchMedia('(pointer: coarse)').matches) return
    const el = document.documentElement
    if (!document.fullscreenElement && el.requestFullscreen) {
      el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {})
    }
  } catch {
    /* unsupported */
  }
}
