# Tahi. A game of push & tease

A two-player arena game for **consenting adults (18+)**, built with Vite and React.
Knock your partner out of a shrinking ring, grab power-ups, and settle the stakes with
a dare at the end.

There are two ways to play:

- **Two phones.** One of you opens a room and sends the four-letter code (or the invite
  link). The other joins from their own phone, wherever they are.
- **One phone.** Lay it flat between you. Each of you plays from your own end.

## Run it

Needs Node 20.19 or newer.

```bash
npm install
npm start          # builds, then serves the game and the rooms on port 3000
```

`npm start` prints a local URL and a network URL. Phones on the same Wi-Fi can open
the network URL. While you work on the code, `npm run dev` gives you the same thing
with hot reload (rooms included).

### Playing from different places

Rooms run on a small WebSocket server (`server/`), so the game needs a host that runs
Node and allows WebSockets. Static hosts such as GitHub Pages or plain Netlify only give
you one-phone mode.

Any Node host works the same way. For example, on Render, Railway or Fly.io:

- **Build command:** `npm install`
- **Start command:** `npm start`
- The server reads `PORT` from the environment. Health check: `/healthz`.

Rooms live in memory: a restart closes open rooms, and a single server instance is
assumed. The game reconnects by itself after a dropped connection or a locked phone,
and the host can reload without ending the match.

## How to play

- **Move:** drag anywhere. With one phone, drag on your own half.
- **Dash:** tap the dash button, or put a second finger down.
- **Keyboard:** WASD + Space, or the arrows + Enter (both work with two phones).
- **Win a round** by pushing your partner out. After 10 s the ring starts shrinking.
  The first one out loses.

### Power-ups

| Power-up | What it does |
|---|---|
| Rush | Faster, and you hit harder, for 5 s |
| Heavy Petting | Bigger and heavier for 6 s |
| Blown Kiss | A shockwave that blows your partner away |
| Hard to Get | Nearly impossible to push for 4 s |
| Tipsy | Your partner's controls are flipped for 4 s |
| Cuffed | Your partner is slowed and can't dash for 4 s |

### The stakes

- **How hot** (Flirty, Spicy, Wild) sets the tone of the heat cards and the dare ideas.
- **Heat cards** (optional): a small forfeit after every round. They start a notch softer
  than the level you chose and climb as the match goes on.
- **When it's over:** by default **the winner obeys**. The loser writes a dare and the
  winner has to do it. Switch to *the loser obeys* in the lobby if you prefer.
- The commander writes a dare (or takes an idea) and seals it. The other opens it,
  with an optional timer. With two phones the envelope arrives on the other phone.
- **Passing is always allowed.** Talk about limits before you play.

## Code map

- `server/rooms.js`: room codes and the message relay (WebSocket, `/ws`)
- `server/index.js`: production server (static files and rooms)
- `src/net/room.js`: client side of a room, with reconnects
- `src/session.js`: the match as plain data plus `apply(state, action)`. With two
  phones the host's copy is the real one and is sent to the guest.
- `src/useGame.js`: local, host and guest wiring for the session
- `src/game/engine.js`: the simulation (physics, power-ups, rounds, snapshots).
  With two phones it runs on the host, and the guest draws the snapshots it receives.
- `src/game/render.js`, `fx.js`, `icons.js`: canvas drawing and effects
- `src/game/input.js`: touch joysticks and keyboard
- `src/game/audio.js`: Web Audio synth and haptics
- `src/content/spice.js`: heat cards, dare ideas, banter
- `src/components/`: screens (age gate, home, lobby, match, dare)
