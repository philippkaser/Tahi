// Line icons on a 24×24 grid, used both as inline SVG (React) and on the canvas (Path2D).
export const ICONS = {
  // Power-ups
  rush: 'M12 2.8c1.2 3.3 5.4 5.4 5.4 10.3a5.4 5.4 0 0 1-10.8 0c0-2.3 1.1-4 2.4-5.1.1 1.8.9 3 2.1 3.6-.3-3.1.2-6 .9-8.8z',
  heavy:
    'M9.2 8.6V7.3a2.8 2.8 0 0 1 5.6 0v1.3 M12 8.6a5.9 5.9 0 1 1 0 11.8 5.9 5.9 0 0 1 0-11.8z M9.6 14.5h4.8',
  kiss:
    'M2.8 12.2c2.4-.9 3.9-4.4 6.1-4.4 1.3 0 2.2.8 3.1 1.7.9-.9 1.8-1.7 3.1-1.7 2.2 0 3.7 3.5 6.1 4.4 M2.8 12.2c2.6 3.6 5.6 5.2 9.2 5.2s6.6-1.6 9.2-5.2 M5.4 12.6c2.2.5 4.4.8 6.6.8s4.4-.3 6.6-.8',
  shield: 'M7 4.5h10l4 5-9 10.5L3 9.5z M3 9.5h18 M10.2 4.5 8.4 9.5 12 20l3.6-10.5-1.8-5',
  tipsy: 'M5 5h14l-7 8z M12 13v7 M8.5 20h7 M14.8 8.2l3.4-5.4 M7.6 7.7h8.8',
  cuffs:
    'M3.6 14.6a4.6 4.6 0 1 0 9.2 0 4.6 4.6 0 1 0-9.2 0z M11.2 9.4a4.6 4.6 0 1 0 9.2 0 4.6 4.6 0 1 0-9.2 0z M7.6 9.2 9.4 7.4 M14.6 16.6l1.8-1.8',
  // UI
  dash: 'M5 6.5 10.5 12 5 17.5 M12 6.5l5.5 5.5-5.5 5.5',
  pause: 'M9 6v12 M15 6v12',
  share: 'M12 3.5v11 M7.5 8 12 3.5 16.5 8 M5 12.5v7h14v-7',
  copy: 'M8.5 8.5h11v11h-11z M15.5 8.5v-4h-11v11h4',
  back: 'M14.5 5.5 8 12l6.5 6.5',
  check: 'M5 12.5l4.5 4.5L19 7.5',
}

const cache = new Map()
export function iconPath(name) {
  if (!cache.has(name)) cache.set(name, new Path2D(ICONS[name]))
  return cache.get(name)
}

/** Stroke an icon centred at (0, 0), `size` units across. */
export function strokeIcon(ctx, name, size, color, width = 1.7) {
  ctx.save()
  ctx.scale(size / 24, size / 24)
  ctx.translate(-12, -12)
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.stroke(iconPath(name))
  ctx.restore()
}
