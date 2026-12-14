# DRIFT Casino

The wallet's BTC / ETH / SOL / USDT options change how the balance is displayed.

## Run
Requires Node 22.13+ (uses built-in `node:sqlite`; no dependencies).

    npm start        # http://localhost:3000
    npm test

Env: `PORT`, `DB_FILE` (default `data/rug.db`), `COOKIE_SECURE=1` when served over HTTPS.

## Front end (`public/`)
- `core.js` – app shell: wallet window and display currency, rewards, search, sidebar, chat and support windows, sign in, router.
- `games.js` – game artwork, the live Crash engine, the shared game page (Manual and Auto modes) and every game.
- `home.js` – the lobby (VIP progress, promotions, Originals and Slots rows, rewards, bets, leaderboard) and the Originals, Slots, Promotions, Rewards, VIP, Bets and Leaderboard pages.
- `fx.js` – synthesized sounds and visual effects.

Games (RUG Originals): Crash, Mines, Dice, Wheel, Moles, Candleflip, Trick or Treat, Breakout, Straddle. Every game has an Auto mode (number of bets, raise on win or loss, stop on profit or loss).

Slots: 60 tiles. Drop artwork into `public/slots` named `1.png` … `60.png` (jpg/webp also work); missing ones show a numbered placeholder. Slots are not playable yet.

Rewards: VIP ranks by total wagered (Bronze → Diamond), rakeback, daily and weekly loss-back, level-up bonuses, a daily lucky spin and a daily drop. Support tickets are saved on the server (`tickets` table).

## Backend
- Accounts: sign-up/login, scrypt password hashes, random session tokens (stored hashed), HttpOnly SameSite cookies, login throttling.
- All game outcomes are decided on the server; clients only send a bet and choices.
- Crash is one shared round streamed to everyone over SSE (`/api/std/stream`).
- BBC and Mines rounds are stored in the DB, so a reload or restart doesn't lose a bet (`GET /api/active` resumes them).
- Global chat is stored in SQLite (last 500 messages), one message per 1.5s per player.
- Daily reward: 100 coins every 24h (does not count as leaderboard profit). Referrals: sign up with `/?ref=name`.

## API (JSON, cookie auth)
`POST signup|login|logout|reset|bonus|chat` · `GET me|active|health|leaderboard|feed|stats|odds|chat`
Games: `POST std/buy|std/sell|std/auto|dice|wheel|moles|tot|cf|bo|str|bbc/start|bbc/stop|clu/start|clu/pick|clu/cash`
