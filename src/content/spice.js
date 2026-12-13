// All the words that turn up the heat. Dares are written from the commander's point of view:
// "me" is whoever gives the order, "you" is whoever has to do it.

export const HEAT_LEVELS = [
  { id: 'flirty', icon: '😘', label: 'Flirty', blurb: 'Kisses, whispers, slow touches.' },
  { id: 'spicy', icon: '🌶️', label: 'Spicy', blurb: 'Clothes start coming off.' },
  { id: 'wild', icon: '🔥', label: 'Wild', blurb: 'No more holding back.' },
]

const LEVEL_IDS = HEAT_LEVELS.map((l) => l.id)

/** Small forfeits between rounds. {other} is the other player's name. */
const HEAT_CARDS = {
  flirty: [
    'Give {other} a compliment that makes them blush.',
    'Kiss {other}’s hand like you mean it.',
    'Hold eye contact with {other} for 10 seconds. No laughing.',
    'Whisper something naughty in {other}’s ear.',
    'Give {other} a 15-second shoulder rub.',
    'Tell {other} what you’re wearing underneath.',
    'Kiss {other} on the cheek — slowly.',
    'Tell {other} the first thing you noticed about them.',
  ],
  spicy: [
    'Take off one item of clothing.',
    'Kiss {other}’s neck for 10 seconds.',
    'Play the next round sitting on {other}’s lap.',
    '{other} picks one item of your clothing to come off.',
    'Whisper what you’ll do if you win. In detail.',
    'Give {other} a kiss — they choose where.',
    'Let {other} run their fingers anywhere above your waist for 10 seconds.',
    'Bite your lip and stare at {other} until they look away.',
  ],
  wild: [
    'Lose one layer. Now.',
    'Let {other} kiss you anywhere for 10 seconds.',
    'Play the next round with {other}’s hand on your thigh.',
    'Take off something of {other}’s — using only your teeth.',
    'Close your eyes. {other} may touch you anywhere for 10 seconds.',
    'Let {other} take off an item of your clothing — slowly.',
    'Describe exactly where you want {other}’s mouth tonight.',
    'Kiss {other} until they say stop.',
  ],
}

/** Ideas for the final dare. The commander can tap one to use it or edit it. */
const DARES = {
  flirty: [
    'Give me a slow 60-second massage — wherever I point.',
    'Kiss me like it’s our very first kiss.',
    'Whisper three things you find irresistible about me.',
    'Slow dance with me to a song I pick.',
    'Kiss my neck until I say stop.',
    'Feed me something sweet — no hands allowed.',
    'Tell me about the moment you first wanted me.',
    'Kiss me somewhere you’ve never kissed me before.',
    'Play with my hair for two minutes while you whisper to me.',
    'Undo one button, zip or clasp of mine — as slowly as you can.',
  ],
  spicy: [
    'Take off one item of clothing — and make it a show.',
    'Give me a 60-second lap dance.',
    'Kiss your way from my wrist all the way up to my neck.',
    'Let me blindfold you, then guess where I kiss you. Three tries.',
    'Remove one item of my clothing using only your teeth.',
    'Tell me your hottest fantasy about me. Don’t skip the details.',
    'Sit on my lap for two minutes and don’t move, whatever I do.',
    'Trace an ice cube anywhere I choose.',
    'Strip down to your underwear and stay that way for the rematch.',
    'Trace my body with your fingertips while holding eye contact.',
  ],
  wild: [
    'Strip — slowly — while I watch.',
    'Hands behind your back. Use only your lips on me for three minutes.',
    'Let me tie your wrists and have my way with you for five minutes.',
    'Kiss me anywhere I point. Three times. No refusing.',
    'Show me exactly how you like to be touched.',
    'You’re mine for the next ten minutes. Say yes to every request.',
    'Undress me one piece at a time, kissing every spot you uncover.',
    'Blindfolded, let me tease you for three minutes. You can’t touch me.',
    'Use only your mouth to tease me for one minute — wherever I choose.',
    'Tell me what you want to do to me tonight. Then do the first part.',
  ],
}

const GO_WORDS = {
  flirty: ['Go!', 'Get close!', 'Flirt!', 'Charm them!'],
  spicy: ['Push it!', 'Make them blush!', 'Get rough!', 'Tease!'],
  wild: ['Take them!', 'No mercy!', 'Make them beg!', 'Claim them!'],
}

const ROUND_LINES = [
  '{w} is on top… for now.',
  '{l} went down way too easily.',
  '{l} is getting flustered.',
  '{w} likes it a little rough.',
  'Careful, {l}. {w} is just warming up.',
  '{l}, you’re blushing.',
  'That looked like it felt good, {w}.',
  '{w} pushed all the right buttons.',
  'Someone’s getting worked up…',
  '{l} fell for {w}. Again.',
  '{w} knows exactly how to handle {l}.',
  'Breathe, {l}. It’s only getting hotter.',
]

const DRAW_LINES = [
  'You went down together. How romantic.',
  'Double knockout — neither of you could resist.',
  'Tangled up and tumbling. Run it back.',
]

const AFTER_LINES = [
  'That’s what I like to see.',
  'Someone’s blushing…',
  'Good. Very good.',
  'Mmm. Again?',
  'Revenge is a dish best served… closer.',
]

const pick = (list) => list[Math.floor(Math.random() * list.length)]
const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '')

export function shuffled(list) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * A heat card for whoever performs this round. Starts one notch below the chosen heat and
 * climbs to it as the match goes on. `used` (a Set) avoids repeats within a match.
 */
export function pickHeatCard(heatId, roundsPlayed, otherName, used) {
  const max = Math.max(0, LEVEL_IDS.indexOf(heatId))
  const tier = Math.max(0, Math.min(max, max - 1 + Math.floor(roundsPlayed / 2)))
  const pool = HEAT_CARDS[LEVEL_IDS[tier]]
  const fresh = pool.filter((c) => !used?.has(c))
  const card = pick(fresh.length ? fresh : pool)
  used?.add(card)
  return fill(card, { other: otherName })
}

export const dareIdeas = (heatId) => shuffled(DARES[heatId] ?? DARES.spicy)
export const goWord = (heatId) => pick(GO_WORDS[heatId] ?? GO_WORDS.spicy)
export const roundLine = (w, l) => fill(pick(ROUND_LINES), { w, l })
export const drawLine = () => pick(DRAW_LINES)
export const afterLine = () => pick(AFTER_LINES)
