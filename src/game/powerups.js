// Power-ups that spawn in the arena. `target` says who the effect lands on.
export const POWERUPS = {
  rush: {
    icon: '🔥',
    name: 'Heat Rush',
    desc: 'You get faster and hit harder for 5s.',
    dur: 5,
    target: 'self',
    color: '#ff7a3d',
  },
  thicc: {
    icon: '🍑',
    name: 'Thicc',
    desc: 'You grow bigger and heavier for 6s.',
    dur: 6,
    target: 'self',
    color: '#ff9a7a',
  },
  kiss: {
    icon: '💋',
    name: 'Kiss Blast',
    desc: 'A shockwave that blows your partner away.',
    dur: 0,
    target: 'other',
    color: '#ff2d6f',
  },
  shield: {
    icon: '💎',
    name: 'Hard to Get',
    desc: 'Almost impossible to push for 4s, and they bounce off you.',
    dur: 4,
    target: 'self',
    color: '#7ad7ff',
  },
  tipsy: {
    icon: '🍷',
    name: 'Tipsy',
    desc: "Flips your partner's controls for 4s.",
    dur: 4,
    target: 'other',
    color: '#c03dff',
  },
  cuffs: {
    icon: '⛓️',
    name: 'Cuffed',
    desc: 'Your partner slows down and can’t dash for 4s.',
    dur: 4,
    target: 'other',
    color: '#c9c9de',
  },
}

export const POWERUP_KINDS = Object.keys(POWERUPS)
