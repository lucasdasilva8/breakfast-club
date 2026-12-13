# Leaf & Margin

Chapter-by-chapter book discussions — read on your own, talk in the margins together. No book text is hosted; readers bring their own copies.

## Features (MVP)

- Retro paper / warm earthy web UI
- Home hero + top commented books this week + suggestions
- Open Library search and book hubs
- Chapter comment threads with replies
- Personal reading log (`/library`: want / reading / finished)
- Auth via email + password (optional Google OAuth)

## Quick start

```bash
npm install
cp .env.example .env
npx prisma migrate dev
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | SQLite path locally (`file:./dev.db`) or Postgres URL in production |
| `AUTH_SECRET` | Auth.js secret (`openssl rand -base64 32`) |
| `AUTH_URL` | App URL (`http://localhost:3000`) |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | Optional Google sign-in |

## Database

- **Local (default):** SQLite via `DATABASE_URL="file:./dev.db"` — works with no Docker.
- **Postgres locally:** `docker compose up -d`, set `DATABASE_URL` to `postgresql://leaf:leaf@localhost:5432/leaf_and_margin`, change `provider` in `prisma/schema.prisma` to `postgresql`, then `npx prisma migrate dev`.
- **Production:** hosted Postgres (Neon, Supabase, Vercel Postgres). Same provider switch + migrate.

## Stack

Next.js (App Router), Prisma, Auth.js, Open Library API, Tailwind CSS.
