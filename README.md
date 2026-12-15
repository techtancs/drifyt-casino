# DRIFT Casino

The wallet's BTC / ETH / SOL / USDT options change how the balance is displayed.

## Run locally
Requires Node 22+ and a PostgreSQL database (Supabase). See **DEPLOY.md** for the full Vercel + Supabase setup.

    npm install
    cp .env.example .env     # then fill in DATABASE_URL
    npm start                # http://localhost:3000
    npm test                 # needs TEST_DATABASE_URL (tests run in a throw-away schema)

Env: `DATABASE_URL` (required), `ADMIN_USERNAME` / `ADMIN_PASSWORD` (optional, creates/promotes the admin account), `PORT` (local only).

## Front end (`public/`)
- `core.js` – app shell: wallet window and display currency, rewards, search, sidebar, chat and support windows, sign in, router.
- `games.js` – game artwork, the live Crash engine, the shared game page (Manual and Auto modes) and every game.
- `home.js` – the lobby (VIP progress, promotions, Originals and Slots rows, rewards, bets, leaderboard) and the Originals, Slots, Promotions, Rewards, VIP, Bets and Leaderboard pages.
- `fx.js` – synthesized sounds and visual effects.

Games (RUG Originals): Crash, Mines, Dice, Wheel, Moles, Candleflip, Trick or Treat, Breakout, Straddle. Every game has an Auto mode (number of bets, raise on win or loss, stop on profit or loss).

Slots: 60 tiles. Drop artwork into `public/slots` named `1.png` … `60.png` (jpg/webp also work); missing ones show a numbered placeholder. Slots are not playable yet.

Rewards: VIP ranks by total wagered (Bronze → Diamond), rakeback, daily and weekly loss-back, level-up bonuses, a daily lucky spin and a daily drop. Support tickets are saved on the server (`tickets` table).

## Backend
- Hosted as Vercel serverless functions: `api/[...path].js` receives every `/api/...` request and `lib/app.js` routes it. `server.js` is only a local dev server.
- Data lives in Supabase PostgreSQL (`supabase/schema.sql`); nothing is kept in server memory or local files.
- Accounts: sign-up/login, scrypt password hashes, random session tokens (stored hashed), HttpOnly SameSite cookies, login throttling (counted in the `rate_hits` table).
- All game outcomes are decided on the server; clients only send a bet and choices. Bets and payouts are single atomic SQL statements.
- Crash is one shared round for everybody. Each round is a row in `crash_rounds` whose price path is derived from a secret seed and the clock, so any function instance can compute the current state; browsers poll `GET /api/std/state` (about 2-3 times a second). Auto cash-outs and rugs are settled exactly once by whoever polls next.
- BBC and Mines rounds are stored in the DB, so a reload doesn't lose a bet (`GET /api/active` resumes them).
- Global chat is stored in the DB (last 500 messages), one message per 1.5s per player.
- Daily reward: 100 coins every 24h (does not count as leaderboard profit). Referrals: sign up with `/?ref=name`.

## API (JSON, cookie auth)
`POST signup|login|logout|reset|bonus|chat` · `GET me|active|health|leaderboard|feed|stats|odds|chat|std/state`
Games: `POST std/buy|std/sell|std/auto|dice|wheel|moles|tot|cf|bo|str|bbc/start|bbc/stop|clu/start|clu/pick|clu/cash`
