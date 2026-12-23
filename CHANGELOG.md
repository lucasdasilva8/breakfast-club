# Breakfast Club — change log

Short running notes of what shipped and why. Newest first.

To **backtrack** a change: find the commit under an entry, then  
`git log --oneline` / `git show <hash>` / `git revert <hash>` (or check out an older commit locally).

---

## 2026-12-22

### Shelfle: stricter autocorrect
- One word is enough only for a 1–2 word title’s distinctive word; longer titles need at least 2 meaningful words covering half the title. Known short names (“mockingbird”) still pass
- A clipped title shows “Say more of the title” and can be retried
- A timed-out prompt is no longer looked up as a book titled “timed out”

### Reading tracker, friends and reader profiles
- Did-not-finish status, editable start/finish dates, page progress, custom shelves
- Yearly goal and year-in-books page at `/readers/[id]/stats`
- Profile setup, favorite genre, “Set as favorite” on book pages, taste match, public or friends-only shelves and stats
- Remove friend, cancel/decline from more places, profile link, pending-request badge, friend activity feed
- CSV imports no longer stamp today as the finish date; did-not-finish rows import as DNF
- Database migration `20261222230000_reader_tracking` (additive; `start:render` applies it)

## 2026-12-19

### Shelfle midnight ET rollover
- Daily questions now change at 12:00 AM America/New_York instead of UTC midnight (7 PM ET)
- `/daily` reloads on that midnight so a tab left open still gets the new shelf

## 2026-12-15

### Shelfle bible cap + daily prompt freshness
- Bare “bible” / “holy bible” no longer bank-matches or autocorrects into Gutenberg etc. — name the edition (e.g. Gutenberg Bible)
- Daily picker avoids the previous 2 UTC days’ prompts (fixes same-feeling shelves on the small bank)
- Unplayed today can re-lock when overlap with yesterday is still too high
- Pull polish: flight wake + dust motes, smoother continuous handoff

### Shelfle end screen + “could’ve said”
- Answer shelf now uses locked day banks (not the thin static prompt list)
- Post-game: cleaner score/percentile header, your climbs recap, collapsed answer shelf with “you said” + rarity points
- Highlights your title in the per-prompt lists

### Shelfle shelf→flight→card pull
- Slow continuous shelf tease, then quicker single-ease flight + card open (no mid keyframe “intervals”)
- Dropped mid-animation filters / 3D rotates (main stutter source); climb flash is an overlay
- Climb pulse waits until the open finishes so motions don’t fight

### Shelfle smoother pull + fixed ladder climb — `008b8a7`
- Book emerge / spine pull slowed with more keyframes (less choppy)
- Climber now rises via `bottom %` on the ladder (translateY % never left the character box)

### Shelfle locked day banks (Krillion-style, light compute) — `437d3e4`
- Each day snapshots curated answers onto `ShelfleDay.answerBanks` for fast matching
- Play: bank/fuzzy first; OL only on miss (timeout); LLM opt-in via `SHELFLE_LLM_ON_SUBMIT=1`
- Optional cron enrich: `/api/shelfle/ensure?enrich=1` to widen banks without slowing players

### Shelfle faster load + daily prompt automation — `42ce332`
- `/daily` parallel fetch; catalogs lazy-load; lighter leaderboard query
- Open Library / LLM calls time out instead of hanging
- Client auto-reloads when the UTC day rolls; hardened `ensureShelfleDay` races
- Document optional cron → `/api/shelfle/ensure` + `SHELFLE_CRON_SECRET`

## 2026-12-14

### Shelfle: misshelved must retry — `19f0474`
- Invalid answers no longer advance the prompt — keep trying until a hit or the timer ends
- Timeout still records a miss and moves on

### Platform hygiene: timer, names, friends, Shelfle validator, architecture map — `3d5b226`
- Shelfle timer no longer resets when it hits 0 (submit via ref; effect deps fixed)
- Public nickname / display-name profanity filter
- Friends: search shows Friends / Cancel / Accept; mutual-add notifies; cancel outgoing
- `src/lib/shelfle/validate-answer.ts` — bank → OL → optional LLM judge
- `docs/ARCHITECTURE.md` — frontend/backend map for future fixes

### Bulk catalog seeder — `3318a97`
- `npm run seed:catalog` pulls hundreds of Open Library titles (subjects + staples) into Postgres
- Browse catalog limit raised to 1000 so larger shelves show up on the site

### Shelfle results: drop climb log — `a5ffb79`
- Keeps the bell curve / YOU / percentile results; removes the climb log block

### Shelfle Krillion-style results curve — `8363479`
- End screen: big score, smooth field bell curve with YOU marker, “better than X%”
- Climb log under the curve (7 prompts, higher = rarer) + leaderboard

### Shelfle field distribution graph — `b9aa376`
- End screen shows a score histogram for today’s finishes with your bucket marked
- Rank / “beat X%” summary above the leaderboard list

### Shelfle bigger ladder climber — `c6aa3d3`
- Larger side ladder + climber; limbs alternate in a rung-step climb

### Shelfle scoring, autocorrect, climber + smoother motion — `a9f4b91`
- Flat rarity points every prompt (Lost Folio 100 → Dog-ear 12); points = climb meters
- Stronger typo autocorrect (edit-distance); near-misses show “corrected from …”
- Side ladder climber from the bottom; climb height tracks rarity
- Softer climb/reveal/limb easings for less janky motion

### Shelfle open shelves + autocorrect (Krillion-style) — `22cacd5`
- Accepts far more titles via Open Library when they fit the prompt
- Rarity from familiarity (popular → Dog-ear, obscure → Lost Folio)
- Autocorrects near-miss spellings and shows “corrected from …”

### Shelfle smarter matching + wider answer shelves — `0c8ac2a`
- Fuzzy / alias matching (apostrophes, typos, “by author”, series titles)
- Much larger accepted-answer banks (~20+ titles per prompt on average)

### Shelfle full-bleed shelves + fireflies — `dff1660`
- Bookshelf wall fills the whole game backdrop (denser rows, edge to edge)
- Soft drifting fireflies for café-night ambiance

### Play Shelfle sign + wishlist + on cards — `6f0bc89`
- Tilted **Play Shelfle** sign above the Breakfast Club hero
- Yellow **+** beside book titles to add Want to read in one tap

### Shelfle daily #1 systems: 7 prompts / 100 pts + climb API — `71e83a9`
- Seven shared prompts per UTC day (Daily #1 starts 2026-12-14); perfect run = 100
- Locked via `ShelfleDay` + `/api/shelfle/today` and `/api/shelfle/ensure`
- Fuller answer banks; full-bleed shelf; side ladder; stronger climb motion by rarity

### Shelfle handmade pixel shelf + café UI — `afb3ff2`
- Replaces watermarked stock art with a procedural multi-row pixel bookshelf
- Restores coffee-shop dark wood / cream / amber answering UI (no blue dive chrome)
- Spine still pulls out with rarity glow; climb + 25s timer kept

### Shelfle Krillion-style climb + timer — `a70707b`
- Pixel bookshelf photo background that climbs higher with rarer pulls
- Book literally emerges from the shelf with rarity glow; 25s timer; Enter submits
- HUD: HEIGHT / PROMPT / SCORE + bottom PULL bar like the dive UI

### Shelfle answer banks + pixel bookshelf — `96f1d89`
- Historical / bookish prompts with curated multi-tier answer shelves (Dog-ear → Lost Folio)
- Scoring matches known titles; after the run you can browse every valid answer
- Pixel bookshelf stage, oversized answer box, pull-out book glow reveal by rarity

### Shelfle full-screen daily — `8040e9a`
- Renames Rare Shelf → **Shelfle**: full-viewport café theme, less copy, floating books + climbing stack
- Rarity tiers as book puns: Dog-ear → Bookworm → Shelf Goblin → First Edition → Lost Folio
- Hides club header/footer on `/daily`; nav label is Shelfle

### Club stars on shelves + Rare Shelf daily game — `87fa24e`
- Book cards show star ratings / averages so club opinion is obvious
- New **Daily** tab: Rare Shelf — 5 prompts, rarer answers score higher, no login, burst effects + leaderboard

## 2026-12-13

### Soft top header + shorter hero slogan — `7ae1c0b`
- Header back at the top, quieter so it blends with the page; word links again
- Hero keeps a short slogan; longer club copy moves lower on the home page

### Right-side full-height symbol nav — `39715ca`
- Desktop rail moves to the right and spans the full window height
- Nav items (and logo) are symbols; hover/focus shows what they do

### Fix tap-to-rate + desktop side oval nav — `7c7693a`
- Rating saves more reliably (errors surface, bigger touch targets)
- Desktop header becomes a tall translucent oval docked to the left

### Profile page polish + simpler header brand — `21ee507`
- Profile shows finished / reading / want / friends / notes stats
- Caption + favorite book (from whole shelf) with cover preview
- Header emblem simplified to just **Breakfast Club**

### Unique club header + restored hero title — `63adab9`
- Header becomes a cafe marquee: wood rails, brand plaque with mini book spines, ticket-style nav
- Restored fuller hero title / lede / support / points; removed Browse → Chapter → Friends chips

### Friends, richer profiles, livelier How it works — `edb5703`
- Add friends (search, request/accept), public `/readers/[id]` profiles
- Caption, favorite book, currently reading, “likes to talk about,” cheer a friend’s read
- Nav **Friends**; profile edit on `/me`; comment names link to profiles
- How it works becomes a 4-stop interactive track

### Cozier bookworm / cafe look — `b6024a8`
- Kept sunshine yellow; added library wood, amber, and leather accents
- Stronger paper grain + light linen texture; warmer window-light background
- Wood shelf rails under book grids and the browse rail
- Softer book-card and cover shadows; italic display headings
- Small footer line for the “pull up a chair” vibe

### Change log file added — `54a836b`
- `CHANGELOG.md` for tracking / backtracking shipped work

### Homepage simpler for return visits — `afa5bab`
- Hero cut down to brand + one line + Browse / How it works
- Product story moved into nav (Browse, Chapters, Library, Suggest, How it works)
- Cover collage bigger, lighter, takes more of the first screen
- Shelf blurbs shortened

### User data survives app updates — `082015e`
- Switched production off ephemeral SQLite onto Render Postgres
- Blueprint adds `breakfast-club-db`; start uses `prisma migrate deploy`
- Local setup uses Docker Postgres (see README)
- Note: free Render Postgres still expires after ~30 days unless upgraded

### My Library fuller — `8adbc15`
- Add-book CTAs that go to Browse
- Side “reading map” of themes from shelves + ratings
- CSV import collapsed into a small side panel

### Browse-first popular shelves — `063096a`
- Homepage popular rail you can scroll
- Search page opens as Browse on popular titles + genre chips

### Phone layout — `5149cbf`
- Mobile nav and spacing so the club works cleanly on small screens

### Example note labels — `f7ec4c2`
- Seeded margin notes marked as examples so they aren’t confused with real users

### Spoiler shields, anchors, buddy reads, CSV — `25d914a`
- Chapter spoiler locks based on reading progress
- Beginning / Middle / End anchors (+ optional quote) on notes
- Community-editable chapter lists
- Buddy Read invite links + notifications
- Goodreads / StoryGraph CSV import into Library

### Seed notes + new catalog books — `d1276ae`
- Starter margin conversations on deploy when the DB is empty
- Newly added / searched books show up on home shelves

### Genres, blurbs, shelf dedupe — `f2ba607`
- Curated club genres instead of noisy Open Library tags
- Cleaner blurbs; homepage shelves avoid repeating the same title

### Covers + search/login polish — `e631f5d`
- Same-origin cover proxy (fixes CDN hotlink 403s)
- Search filters and login cleanup

### Wider UI, richer book/chapter pages — `1fd91e4`
- Full-width layout
- Stronger book hubs and chapter threads

### Ratings + auth hardening; plants removed — `db1b8c0`
- Beli-style ratings
- Password / rate-limit / security headers polish
- Side garden plants removed

### Ratings + club suggestions — `4a17d12`
- Book ratings and “club suggests” shelf

### Game-stage look — `b6d045b`
- Warm yellow game chrome (plants added here; later removed)

### Seed popular books — `e8bbae6`
- Script to pull well-known titles into the catalog

### Forums — `dcce791`
- Genre boards + user-created forums

### Yellow join/sign-in refresh — `0badf8e`
- Visual refresh and working join / sign-in

### Render Blueprint — `5637e7d`
- Public deploy path via Render + GitHub (originally SQLite browse demo)

### Rebrand + denser home — `d5ed50e` (+ hero cover fixes `79798d2`–`fd69a64`)
- Leaf & Margin → Breakfast Club
- Hero cover collage fills mid-width screens

### MVP close-out — `9d4e292`
- Profile page, scroll reveal, safer book create

### Initial MVP — `d99a29e`
- Chapter forums, personal library, home discovery (as Leaf & Margin)

---

## How to add a new entry

When you ship something meaningful, add a block at the **top** of the dated section (or a new date):

```md
### Short plain title — `commitHash`
- What changed in everyday language
- Anything someone might need when rolling back
```

Keep it short. Commit message = detail; this file = the gist.
