# Breakfast Club — architecture map

Use this when fixing bugs or adding features. Prefer small changes inside the owning folder; don’t scatter Shelfle logic into forums or vice versa.

## High-level

| Layer | Where | Role |
|-------|--------|------|
| **Routes (UI)** | `src/app/` | Next.js App Router pages + API routes |
| **Components** | `src/components/` | Shared React UI (Shelfle game lives in `DailyGame.tsx`) |
| **Server actions** | `src/lib/actions.ts` | Mutations from forms (friends, shelf, Shelfle submit) |
| **Domain libs** | `src/lib/*.ts` + `src/lib/shelfle/` | Business logic, DB helpers, Open Library |
| **Data** | `prisma/` | Schema, migrations, seed scripts |
| **Styles** | `src/app/globals.css`, `src/app/shelfle.css` | Global + Shelfle full-screen |

## Frontend map (`src/app`)

| Path | Purpose |
|------|---------|
| `/` | Home / café landing |
| `/search` | Catalog browse (local DB) + optional web search |
| `/library` | Signed-in shelf (`BookLog`) |
| `/daily` | Shelfle daily game |
| `/friends` | Friend search, requests, list |
| `/readers/[userId]` | Public profile + add/accept friend |
| `/me` | Own profile edit |
| `/forums` | Club forums |
| `/api/shelfle/*` | Shelfle day lock helpers |
| `/api/auth/*` | Auth.js |

## Backend / domain map (`src/lib`)

| Module | Own |
|--------|-----|
| `auth.ts` / `session.ts` / `security.ts` / `profanity.ts` | Auth + input hardening |
| `prisma.ts` | DB client |
| `books.ts` / `openlibrary.ts` / `covers.ts` | Catalog + Open Library |
| `friends.ts` | Friendship queries / status |
| `forums.ts` | Forums |
| `daily-game.ts` | Shelfle day prompts, scoring, leaderboard |
| `shelfle/` | **Answer validation entry** (`validate-answer.ts`) |
| `shelfle-bank.ts` / `shelfle-extra.ts` / `shelfle-mega.ts` | Prompt + answer banks |
| `shelfle-match.ts` / `shelfle-resolve.ts` | Fuzzy match + OL resolve |
| `actions.ts` | All server actions (keep thin; call domain libs) |

## Shelfle answer pipeline

```
ensureShelfleDay (UTC)
  → lock 7 prompt ids
  → snapshot curated answer banks onto ShelfleDay.answerBanks (cheap)
  → optional ?enrich=1 (cron): light Open Library top-ups

Player submit → actions.submitDailyAnswer
  → sanitize name + answer
  → promptDef from locked day banks
  → shelfle/validate-answer
       1. bank / fuzzy (fast path)
       2. Open Library on miss only (short timeout; SHELFLE_OPEN_ACCEPT=0 to disable)
       3. LLM only if SHELFLE_LLM_ON_SUBMIT=1 + key/URL
  → scoreMatched / DailyAnswer row
```

When improving acceptance quality, expand **curated banks** or run **ensure?enrich=1** — don’t put heavy work on every guess.

## Friends pipeline

```
/friends or /readers/[id]
  → sendFriendRequest / respondFriendRequest / cancelFriendRequest
  → Friendship PENDING | ACCEPTED
  → Notification friend_request | friend_accept
```

Status helpers: `getFriendshipStatus`, `searchReaders` (includes `friendStatus`).

## Catalog growth

| Script | When |
|--------|------|
| `npm run seed:books` | Small curated list |
| `npm run seed:catalog` | Hundreds via Open Library subjects (manual / ops) |
| `npm run seed:bootstrap` | Deploy: only if catalog nearly empty |

Browse reads **Postgres**, not live OL.

## Conventions for adjustments

1. **UI copy / layout** → `src/app/...` or `src/components/...` + CSS  
2. **Rules / scoring / matching** → `src/lib/...` (never only in the component)  
3. **Schema changes** → `prisma/schema.prisma` + migration  
4. **Ship notes** → `CHANGELOG.md`  
5. Prefer extending existing modules over new parallel systems  

## Env knobs (Shelfle LLM optional)

| Var | Effect |
|-----|--------|
| `OPENAI_API_KEY` | Enable LLM fallback judge via OpenAI |
| `SHELFLE_LLM_URL` | Custom judge endpoint (JSON in/out) |
| `SHELFLE_LLM_MODEL` | Model id (default `gpt-4o-mini`) |
| `SHELFLE_CRON_SECRET` | Protects `POST /api/shelfle/ensure` for daily lock cron |

## Shelfle day automation

1. **Lazy lock:** first request to `/daily` or submit calls `ensureShelfleDay` for the America/New_York calendar date (rolls at 12:00 AM ET) and stores 7 prompt IDs in `ShelfleDay`.
2. **Client rollover:** `/daily` reloads when the ET day changes (timer aimed at midnight ET, plus a 15s backup check and tab focus).
3. **Optional cron:** schedule `GET/POST https://YOUR_APP/api/shelfle/ensure` at `0 0 * * *` America/New_York (or `0 5 * * *` UTC in winter / `0 4 * * *` UTC in summer) with header `x-shelfle-secret: $SHELFLE_CRON_SECRET` so the day is locked at midnight ET.
