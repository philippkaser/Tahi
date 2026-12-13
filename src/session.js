// The shared game session: lobby → match → dare. Plain data plus one `apply` function.
// On one phone it runs locally. Online, only the host runs `apply` and sends the result to
// the guest; `from` (0 = host, 1 = guest, null = same phone) decides who may do what.
import { pickHeatCard, goWord, roundLine, drawLine } from './content/spice.js'

export const COLORS = ['#ec4b3c', '#efe3cf', '#d9a441', '#f29f95', '#4fb3a9', '#9a86f0', '#5f8fe8']
export const DEFAULT_GAME = { heat: 'spicy', winsNeeded: 3, rule: 'winnerObeys', heatCards: true }
const BASE_HEAT = { flirty: 0.12, spicy: 0.3, wild: 0.5 }
const DURATIONS = [0, 30, 60, 120, 300]

export const cleanName = (name, fallback) => String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 14) || fallback

export function displayName(players, i) {
  return players[i]?.name || `Player ${i + 1}`
}

/** Who gives the order and who carries it out, given the winner. */
export function roles(rule, winner) {
  const loser = 1 - winner
  return rule === 'winnerObeys' ? { commander: loser, performer: winner } : { commander: winner, performer: loser }
}

export function createSession(mode, players, game = DEFAULT_GAME) {
  return {
    mode, // 'local' | 'online'
    screen: 'lobby', // lobby | match | dare
    game: { ...DEFAULT_GAME, ...game },
    players, // [{ name, color }, { name, color }] — 0 is the host / bottom seat
    scores: [0, 0],
    round: 0, // bumps for every new round (replays too); used as the arena's key
    firstRound: 1,
    word: 'Go',
    heat: BASE_HEAT.spicy,
    result: null,
    dare: null,
    paused: false,
    used: [],
  }
}

const heatFor = (s, scores) => {
  const base = BASE_HEAT[s.game.heat] ?? 0.3
  return base + (1 - base) * Math.min(1, (scores[0] + scores[1]) / (s.game.winsNeeded * 2 - 1))
}

function startMatch(s) {
  const scores = [0, 0]
  return {
    ...s,
    screen: 'match',
    scores,
    round: s.round + 1,
    firstRound: s.round + 1,
    word: goWord(s.game.heat),
    heat: heatFor(s, scores),
    result: null,
    dare: null,
    paused: false,
    used: [],
  }
}

function finishRound(s, winner) {
  if (winner === 'draw') return { ...s, result: { draw: true, line: drawLine() } }
  const names = [displayName(s.players, 0), displayName(s.players, 1)]
  const loser = 1 - winner
  const scores = s.scores.map((v, i) => (i === winner ? v + 1 : v))
  const matchOver = scores[winner] >= s.game.winsNeeded
  const { commander, performer } = roles(s.game.rule, winner)
  let card = null
  let used = s.used
  if (s.game.heatCards && !matchOver) {
    const picked = pickHeatCard(s.game.heat, scores[0] + scores[1], names[1 - performer], used)
    card = picked.text
    used = [...used, picked.raw]
  }
  return {
    ...s,
    scores,
    used,
    heat: heatFor(s, scores),
    result: {
      winner,
      loser,
      matchOver,
      commander,
      performer,
      card,
      roundNo: scores[0] + scores[1],
      line: roundLine(names[winner], names[loser]),
    },
  }
}

const pickColor = (wanted, taken) => (wanted !== taken && COLORS.includes(wanted) ? wanted : COLORS.find((c) => c !== taken))

/** Returns the next state, or the same object if the action isn't allowed. */
export function apply(s, a, from = null) {
  const may = (who) => from === null || from === who
  const host = may(0)
  const dare = s.dare
  switch (a?.type) {
    case 'setGame': {
      if (!host || s.screen !== 'lobby') return s
      const g = a.patch ?? {}
      const game = { ...s.game }
      if (['flirty', 'spicy', 'wild'].includes(g.heat)) game.heat = g.heat
      if ([2, 3, 4].includes(g.winsNeeded)) game.winsNeeded = g.winsNeeded
      if (['winnerObeys', 'loserObeys'].includes(g.rule)) game.rule = g.rule
      if (typeof g.heatCards === 'boolean') game.heatCards = g.heatCards
      return { ...s, game }
    }
    case 'setPlayer': {
      const i = a.i === 1 ? 1 : 0
      if (!may(i)) return s
      const players = s.players.map((p) => ({ ...p }))
      if (a.name !== undefined) players[i].name = cleanName(a.name, '')
      if (a.color) players[i].color = pickColor(a.color, players[1 - i].color)
      return { ...s, players }
    }
    case 'start':
      return host && s.screen === 'lobby' ? startMatch(s) : s
    case 'roundEnd':
      if (!host || s.screen !== 'match' || s.result || a.round !== s.round) return s
      return finishRound(s, a.winner)
    case 'next':
      if (s.screen !== 'match' || !s.result || s.result.matchOver || a.round !== s.round) return s
      return { ...s, result: null, round: s.round + 1, word: goWord(s.game.heat), paused: false }
    case 'pause':
      if (s.screen !== 'match' || s.result) return s
      return { ...s, paused: !!a.on }
    case 'toDare': {
      if (s.screen !== 'match' || !s.result?.matchOver) return s
      const { commander, performer } = s.result
      return {
        ...s,
        screen: 'dare',
        dare: { stage: 'write', commander, performer, text: '', duration: 0, passes: 0 },
      }
    }
    case 'seal': {
      if (dare?.stage !== 'write' || !may(dare.commander)) return s
      const text = String(a.text ?? '').trim().slice(0, 280)
      if (!text) return s
      const duration = DURATIONS.includes(a.duration) ? a.duration : 0
      return { ...s, dare: { ...dare, stage: 'sealed', text, duration } }
    }
    case 'unseal':
      if (dare?.stage !== 'sealed' || !may(dare.commander)) return s
      return { ...s, dare: { ...dare, stage: 'write' } }
    case 'reveal':
      if (dare?.stage !== 'sealed' || !may(dare.performer)) return s
      return { ...s, dare: { ...dare, stage: 'reveal' } }
    case 'done':
      if (dare?.stage !== 'reveal' || !may(dare.performer)) return s
      return { ...s, dare: { ...dare, stage: 'done' } }
    case 'pass':
      if (dare?.stage !== 'reveal' || !may(dare.performer)) return s
      return { ...s, dare: { ...dare, stage: 'write', text: '', passes: dare.passes + 1 } }
    case 'rematch':
      return s.screen === 'dare' && dare?.stage === 'done' ? startMatch(s) : s
    case 'lobby':
      return { ...s, screen: 'lobby', result: null, dare: null, paused: false }
    default:
      return s
  }
}
