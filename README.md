# Breakfast Club

Chapter-by-chapter book discussions — read on your own, talk in the margins together. No book text is hosted; readers bring their own copies.

## Features (MVP)

- Warm paper / earthy web UI
- Home hero + popular browse shelves + suggestions
- Open Library search and book hubs
- Chapter comment threads with replies
- Personal reading log (`/library`: want / reading / finished)
- Auth via email + password (optional Google OAuth)

## Quick start (local)

```bash
npm install
cp .env.example .env
docker compose up -d
npx prisma migrate dev
npm run seed:bootstrap
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Seed popular “want to read” books

Pulls a batch of well-known titles (plus a few Open Library searches) into your catalog:

```bash
npm run seed:books
```

They show up on the home shelves. Open any book and hit **Want to read** while signed in to put it on your personal library.

## Deploy on Render (data survives updates)

GitHub stores the code; Render runs the app **and** a Postgres database so logins, libraries, ratings, and margin notes are **not** wiped when you ship an update.

1. Push is already on https://github.com/lucasdasilva8/breakfast-club
2. In [Render](https://dashboard.render.com): **New → Blueprint** → pick `breakfast-club`
3. Apply the Blueprint (`render.yaml` creates the web service **and** `breakfast-club-db`)
4. Open the service URL when the deploy finishes

If you already have a Blueprint from the old SQLite setup, sync/update it so Render provisions the Postgres database and sets `DATABASE_URL` from that database. Redeploy once after the DB is linked.

**Important:** free Render Postgres lasts **30 days** (then a short grace period). Upgrade the database plan before it expires if you want accounts to keep working long-term. App code deploys alone will no longer erase user data.

## Environment

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres connection string (local Docker or Render Postgres) |
| `AUTH_SECRET` | Auth.js secret (`openssl rand -base64 32`) — keep stable across deploys |
| `AUTH_URL` | App URL (`http://localhost:3000`) |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | Optional Google sign-in |

## Database

- **Local:** Postgres via `docker compose up -d` and `DATABASE_URL` from `.env.example`.
- **Production:** Render Postgres from the Blueprint (`fromDatabase` → `DATABASE_URL`). Schema updates apply with `prisma migrate deploy` on boot; catalog seed only fills empty tables.
- **Why not SQLite on Render?** The free web filesystem is ephemeral — every redeploy wiped `prod.db`, including signed-up users.

## Change log

See [CHANGELOG.md](./CHANGELOG.md) for a short running history of what shipped (with commit hashes for backtracking).

## Stack

Next.js (App Router), Prisma, Auth.js, Open Library API, Tailwind CSS, PostgreSQL.
