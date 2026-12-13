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

## Deploy notes

SQLite is fine for local development. For Vercel (or similar), switch Prisma `provider` to `postgresql` and set `DATABASE_URL` to a hosted Postgres (Neon, Supabase, etc.), then run migrations against that database.

## Stack

Next.js (App Router), Prisma, Auth.js, Open Library API, Tailwind CSS.
