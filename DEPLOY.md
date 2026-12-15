# Deploying DRIFT on Vercel + Supabase

Your Supabase project already exists, so start at step 1.

## 1. Create the tables (Supabase, about 1 minute)
1. Supabase dashboard -> your project -> **SQL Editor** -> **New query**.
2. Open `supabase/schema.sql` from this project, copy **all** of it, paste it, click **Run**.
3. You should see "Success. No rows returned". (Running it twice is harmless.)
4. Check: **Table Editor** now lists `users`, `sessions`, `chat`, `tickets`, `games`, `rounds`, `transactions`, `feed`, `totals`, `rate_hits`, `crash_rounds`, `crash_positions`.

The script also turns on **Row Level Security** for every table with no policies. That means the public Supabase "anon" key can read nothing here. The website only reaches the database through its own server code.

## 2. Get your database connection string
1. Supabase dashboard -> click **Connect** (top bar of the project).
2. Choose **Transaction pooler** (port **6543**). Copy the URI. It looks like  
   `postgresql://postgres.abcdefgh:[YOUR-PASSWORD]@aws-0-xx-xxxx-x.pooler.supabase.com:6543/postgres`
3. Replace `[YOUR-PASSWORD]` with your database password (Project Settings -> Database -> *Reset database password* if you've forgotten it; Supabase shows the new one once, so save it).
   If the password contains characters like `@ : / # ?`, either pick a password with only letters and numbers, or URL-encode it.
4. Note the **region** of your Supabase project (Project Settings -> General). For speed, put your Vercel functions in the nearest region: Vercel -> Project -> Settings -> Functions -> *Function Region*.

Use the **pooler** string, not the "Direct connection" one. Vercel functions open many short connections and the direct string will run out.

## 3. Optional: copy your old SQLite data into Supabase
Your old database file is `data/rug.db` (not `rugs.db`). It contains 4 accounts (`hello`, `creepy`, `creepy1`, `techtancs`), 1 ticket, 7 transactions and 237 Crash rounds of history, so it is demo/test data. Skip this step if you don't care about them. If you do, on your own computer, in this project folder (Node 22+):

    npm install
    cp .env.example .env          # open .env and paste your DATABASE_URL
    npm run migrate:sqlite        # reads data/rug.db

It keeps everyone's original password, so they can log in as before. It refuses to run twice. (`.env` is in `.gitignore`; never upload it to GitHub.)

## 4. Push the code to GitHub
Replace your repository's files with this project's files (keep `.gitignore` as provided), then commit and push. `package.json` now lists the `pg` dependency and `package-lock.json` is included, so Vercel installs it automatically.

## 5. Vercel settings
Vercel -> your project -> **Settings -> Environment Variables**. Add these for **Production** and **Preview**:

| Name | Value | Where it comes from |
|---|---|---|
| `DATABASE_URL` | the pooler string from step 2, password filled in | Supabase -> Connect -> Transaction pooler |
| `ADMIN_USERNAME` | optional, e.g. `techtancs` | you choose |
| `ADMIN_PASSWORD` | optional, a **new** strong password | you choose |

Tick **Sensitive** on `DATABASE_URL` and `ADMIN_PASSWORD`.

You do **not** need `SUPABASE_URL`, the anon key or the service-role key: the website never uses Supabase's browser library, and keeping the database credentials on the server only is what keeps them off the front end. Never add the service-role key anywhere in `public/`.

`vercel.json` already sets the Framework Preset to "Other", the output folder to `public` and the build command, so you don't change those. (Settings -> General -> Node.js Version: 22.x or 24.x.)

Then **Deployments -> latest -> Redeploy**. (Environment variables only apply to new deployments.)

## 6. Check that it works
1. `https://YOUR-SITE.vercel.app/api/health` shows `{"ok":true}`.
2. Open the homepage, click **Register**, create an account. Supabase -> Table Editor -> `users` shows the new row (the password is a scrambled hash).
3. Log out, log in again; try a wrong password (it is rejected).
4. Play a game; open Crash and watch the live chart.
5. Redeploy once more: your account and balance are still there.

## Security: do this now
The old `server.js` created an admin account `techtancs` with the password written in the source code. If that code was ever in a GitHub repository, treat that password as public. If you imported the old data, log in as `techtancs` with it **once**, open the admin panel and set a new password for yourself. If you didn't import, simply set `ADMIN_USERNAME`/`ADMIN_PASSWORD` to new values. The new code has no passwords in it.

## What changed in behaviour
- **Crash** no longer uses a permanent streaming connection (Vercel functions can't hold one). Each open Crash tab asks the server for the state about 2-3 times a second. The game, rules and odds are unchanged. Keep this in mind for Vercel's free-tier usage limits if many people sit on the Crash page.
- The unused "online viewers" counter is always 0 now.
- Slot pictures are listed at deploy time (`scripts/gen-slots.js`), so adding pictures to `public/slots` takes effect on the next deploy.
- Breakout/Straddle odds come from the pre-computed `lib/odds.json` (`node scripts/gen-odds.js` re-creates it).
