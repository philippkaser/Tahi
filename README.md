# Tahi ♥ — a game of push & tease

A flirty two-player arena game for **consenting adults (18+)**, built with Vite + React.
Lay one phone flat between you, knock your partner out of the shrinking ring, grab
power-ups, and settle the stakes with a dare at the end.

## Run it

```bash
npm install
npm start          # (or npm run dev) serves on your LAN too — open the "Network" URL on your phone
npm run build      # static build in dist/ (works from any host or sub-folder)
```

## How to play

- **Seats:** Player 1 sits at the bottom of the phone, Player 2 at the top. In landscape
  (or on a computer) Player 1 is on the left, Player 2 on the right.
- **Move:** drag anywhere on your half of the screen (floating joystick).
- **Dash:** tap your ⚡ button, or tap a second finger on your half.
- **Keyboard:** Player 1 uses WASD + Space, Player 2 uses the arrows + Enter.
- **Win a round** by pushing your partner out of the ring. After 10 s the ring starts
  shrinking. The first one out loses.

### Power-ups

| | | |
|---|---|---|
| 🔥 | Heat Rush | faster, harder hits for 5 s |
| 🍑 | Thicc | bigger and heavier for 6 s |
| 💋 | Kiss Blast | a shockwave that blows your partner away |
| 💎 | Hard to Get | nearly impossible to push for 4 s |
| 🍷 | Tipsy | flips your partner's controls for 4 s |
| ⛓️ | Cuffed | slows your partner and blocks their dash for 4 s |

### The stakes

- **Heat level** (Flirty 😘 / Spicy 🌶️ / Wild 🔥) sets the tone of the heat cards and dare ideas.
- **Heat cards** (optional): a small forfeit after every round. They start a notch softer
  than your chosen level and climb as the match goes on.
- **When it's over:** by default **the winner obeys** — the loser writes a dare and the
  winner has to do it. Switch to *the loser obeys* in the setup screen if you prefer.
- The commander types a dare (or taps an idea), seals it, hands over the phone, and the
  other player taps to reveal it, with an optional timer.
- **Pass is always allowed.** Talk about limits before you play.

## Code map

- `src/game/engine.js` — pure simulation (physics, power-ups, round logic)
- `src/game/render.js` — canvas drawing
- `src/game/input.js` — two-player touch joysticks + keyboard
- `src/game/audio.js` — Web Audio synth (drone, heartbeat, sound effects, haptics)
- `src/content/spice.js` — heat cards, dare ideas, banter
- `src/components/` — screens (age gate, setup, match, dare)
