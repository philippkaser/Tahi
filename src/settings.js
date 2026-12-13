export const COLORS = ['#ff3d7f', '#ff7847', '#ffc94d', '#2ee6a8', '#3dc2ff', '#a46bff', '#ff5ce1']

export const DEFAULT_SETTINGS = {
  names: ['', ''],
  colors: ['#ff3d7f', '#a46bff'],
  heat: 'spicy',
  winsNeeded: 3,
  // Who has to do the dare at the end. Default: the winner obeys whatever the loser asks.
  rule: 'winnerObeys',
  heatCards: true,
  sound: true,
  vibration: true,
}

export const displayNames = (names) => names.map((n, i) => n.trim() || `Player ${i + 1}`)

/** Who gives the order and who carries it out, given the round/match winner. */
export function roles(rule, winner) {
  const loser = 1 - winner
  return rule === 'winnerObeys' ? { commander: loser, performer: winner } : { commander: winner, performer: loser }
}
