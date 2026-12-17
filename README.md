# Daily Habits

A simple phone-friendly habit tracker, inspired by *Atomic Habits*.

- Add habits with a name and how many times a day (1 for daily, 4 for medicine 4 times a day).
- Check them off each day. Use the ‹ › arrows to fix a missed day (up to 30 days back).
- See a percentage for each habit (last 7 days, last 30 days, or since started).
  Partly-done days count partly: 2 of 4 doses = half a day.
- Optionally log an amount with a habit (such as insulin units) and see how many days in a row
  you've been at the same amount. The app only records amounts; it never suggests one.
- Sort the active list by name, times per day, progress, percent, or start date.
- "Stop tracking" moves a habit to History; "Track again" brings it back.
- "Share this app" emails someone an invitation. Everyone's habits are private.

## How it's built (same setup as Prayer Roll)

| Piece | What it does |
| --- | --- |
| React + Vite (`src/`) | The screens |
| Supabase project **Daily Habits** | Database and email sign-in codes |
| `supabase/migrations/` | Every database change, in order |
| `supabase/functions/send-invite/` | Sends invite emails through Resend |
| Netlify (`netlify.toml`) | Builds the site from GitHub and puts it online |
| Web address | https://habits.weatbrookprayers.com |

## Running it on your computer

1. `npm install` (first time only)
2. `npm run dev`, then open http://localhost:5174

Your Supabase values are in `.env.local` (never uploaded to GitHub). `.env.example` shows the format.
