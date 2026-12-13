// Power-ups that spawn in the ring. `target` says who the effect lands on.
export const POWERUPS = {
  rush: {
    name: 'Rush',
    desc: 'You move faster and hit harder for 5 seconds.',
    dur: 5,
    target: 'self',
    color: '#f0873c',
  },
  heavy: {
    name: 'Heavy Petting',
    desc: 'You grow bigger and heavier for 6 seconds.',
    dur: 6,
    target: 'self',
    color: '#d9a441',
  },
  kiss: {
    name: 'Blown Kiss',
    desc: 'A shockwave that sends your partner flying.',
    dur: 0,
    target: 'other',
    color: '#ec4b3c',
  },
  shield: {
    name: 'Hard to Get',
    desc: 'Almost impossible to push for 4 seconds — they bounce right off.',
    dur: 4,
    target: 'self',
    color: '#9fd0e3',
  },
  tipsy: {
    name: 'Tipsy',
    desc: 'Your partner’s controls flip for 4 seconds.',
    dur: 4,
    target: 'other',
    color: '#b592f2',
  },
  cuffs: {
    name: 'Cuffed',
    desc: 'Your partner slows down and can’t dash for 4 seconds.',
    dur: 4,
    target: 'other',
    color: '#cdc4b8',
  },
}

export const POWERUP_KINDS = Object.keys(POWERUPS)
