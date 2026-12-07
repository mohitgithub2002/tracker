# Day Clock (Next.js + MySQL)

Punch-clock activity tracker: tap an activity to start it, the previous one clocks out automatically. Multi-user, each account sees only its own log. Includes the 24-hour day strip, time card, 7-day averages, PDF report and CSV export.

## Stack
- Next.js 15 (App Router) with API routes, Node 20+
- MySQL / MariaDB via `mysql2` (no ORM, no native binaries)
- Email + password login, scrypt hashing, database-backed sessions (httpOnly cookie, 30 days)

Tables are created automatically on first request, so a fresh empty database needs no manual setup.

## Environment variables
See `.env.example`.

| Variable | Purpose |
| --- | --- |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | MySQL connection (or set `DATABASE_URL` instead) |
| `SEED_OWNER_EMAIL` | Account that receives the log imported from the old Day Clock. If empty, the first account created gets it. |
| `ALLOW_SIGNUP` | `false` stops new sign-ups |

## Existing data
`data/seed.json` holds the activities and entries exported from the Claude-hosted Day Clock. They are imported once, into the `SEED_OWNER_EMAIL` account, the first time that account signs up or logs in.

## Deploy on Hostinger (Node.js web app)
1. hPanel → Databases → MySQL Databases: create a database and user. Note the name, user and host.
2. hPanel → Websites → Add website → Node.js app → upload this zip (or connect a repo).
3. Framework: Next.js. Node version: 20 or 22. Build: `npm run build`. Start: `npm start`.
4. Add the environment variables above, then deploy.
5. Point `track.devmohitgoyal.in` at the app and enable SSL.
6. Open the site and sign up with the `SEED_OWNER_EMAIL` address.

## Local development
```
npm install
cp .env.example .env.local   # fill in your database
npm run dev
```
