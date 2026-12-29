# StreamEast V2

StreamEast V2 is a fast, static sports hub built with **Astro** and deployed to **GitHub Pages**. It combines:

- A red-and-white brand homepage with league discovery in the first screen (hero league panel + full grid directly below) and the supplied article reproduced word-for-word
- Homepage search with realtime, keyboard-accessible suggestions (leagues + matches, prefix matching, arrow keys, Enter/Escape, click-outside)
- Larger homepage quick-link chips; on screens up to 720px they become one swipeable row that gently glides right-to-left and back, pauses on touch/pointer/wheel/keyboard focus, and respects `prefers-reduced-motion`
- Header navigation focused on Live, Upcoming and top leagues: NFL, NBA, NHL, Boxing, Soccer, WWE and F1 (more leagues stay one tap away via the hero panel, league directory and footer; search lives in the homepage hero and footer rather than the header)
- 16 fixed league/sport pages (15 top leagues + an Other Sports catch-all)
- Dynamic match pages generated from the ReedStreams schedule feed
- Build-independent live fallback: late-added or rescheduled matches open in `/watch/?id=...` from refreshed schedules, and unbuilt `/matches/.../` links recover through the 404 page — a failed or delayed build never blocks a live stream
- Live/upcoming schedule boards that refresh in the browser
- An on-demand player that resolves stream servers through ReedStreams
- Locally stored WebP league and team logos
- Organization, WebSite, BreadcrumbList, SportsEvent and Person structured data
- An automatically regenerated, strictly validated `sitemap.xml`
- About/editorial profile, Contact, Privacy, DMCA and Terms pages

The production domain, contact email and optional third-party scripts are controlled by one file: **`site.settings.yml`**. The configured production domain is `https://streameast.directory` (bare domain, no `www`); change `domain` there and every derived value (CNAME, robots.txt, canonicals, schema, sitemap, Open Graph URLs, privacy text and tests) updates on the next build.

---

## Quick start

Requirements: **Node.js 22.23.4+** (the GitHub workflow uses Node 24) and npm.

```bash
npm install
npm run dev       # local dev server
npm run build     # static production build + sitemap/site audits
npm run preview   # preview the built dist/
npm test          # unit tests
npm run check     # Astro + TypeScript diagnostics
```

`dev`, `build`, `check` and `test` automatically run `npm run settings:sync` first (through npm `pre*` hooks), so local runs and GitHub Actions use the same settings pipeline. You can also run it explicitly:

```bash
npm run settings:sync        # validate site.settings.yml + regenerate derived files
npm run settings:check       # validate only and fail if generated files are stale
```

`npm run build` writes the deployable site to `dist/` and fails if:

- `site.settings.yml` is invalid (bad domain, email, placement or an enabled script with empty/placeholder-only code)
- a required output file is missing
- the sitemap contains unsafe, duplicate, non-canonical or dead URLs
- a page lacks one H1, a valid title/description/canonical or required JSON-LD
- an internal link or image points to a missing file
- an enabled settings script is missing from a built page or in the wrong placement, a disabled snippet leaked into the output, or a snippet leaked into client JavaScript
- the homepage article in `dist/index.html` no longer matches the protected word-for-word baseline (`tests/fixtures/article-text.txt`)

Useful maintenance commands:

```bash
npm run snapshot:update      # fetch a fresh ReedStreams snapshot for offline fallback
npm run validate:site        # audit the existing dist/ build
npm run validate:sitemap     # validate sitemap + required outputs in dist/
```

Set `STREAMEAST_OFFLINE=1` before `npm run build` to build entirely from the committed snapshot (no network request). Set `STREAMEAST_SETTINGS_FILE=/path/to/other.yml` to run any command against an alternate settings file (used for verification builds; the default remains `site.settings.yml`).

---

## Site settings (`site.settings.yml`)

**`site.settings.yml` in the project root is the single file to edit** for domain, contact email, homepage title/meta description/article dates, pop-under ads, Histats tracking and optional custom snippets. Commit the change and GitHub Actions validates it, rebuilds and deploys automatically; editing the file directly on GitHub works the same way.

```yaml
domain: streameast.directory # hostname only, e.g. example.com or www.example.com
contact_email: admin@streameast.directory

homepage:
  title: "StreamEast - Live Sports Streaming NBA, NFL, Boxing & More"
  meta_description: "StreamEast offers free live sports streaming in HD. Watch NFL, NBA, NHL, UFC, soccer, and more. No sign-ups, no subscriptions, just live sports action."
  published_time: "2026-12-29"              # YYYY-MM-DD
  modified_time: "2026-12-29"               # YYYY-MM-DD
  updated_time: "2026-12-29T15:30:36+00:00" # ISO 8601 with timezone

popunder:
  enabled: false
  placement: body_end        # head | body_start | body_end
  code: |
    <!-- Paste your pop-under ad code here -->

histats:
  enabled: false
  placement: body_end        # head | body_start | body_end
  code: |
    <!-- Paste your full Histats tracking code here -->

custom_scripts:
  head: ""
  body_start: ""
  body_end: ""
```

- **Do not put secrets in this file** — everything in it ends up in the public site.
- `domain` accepts a hostname (`example.com`, `www.example.com`) or a pasted `https://host/` URL; it is normalized to lowercase without protocol or trailing slash. Ports, paths, query strings, credentials and non-public hostnames are rejected.
- `contact_email` is used on Contact, About, Privacy, DMCA, Terms and in schema.org Organization data.
- `homepage.title` and `homepage.meta_description` drive the homepage `<title>`, meta description, Open Graph/Twitter titles and descriptions and `WebPage` schema name/description. Both are required, trimmed to single lines; the build audit warns when the title exceeds 70 characters or the description exceeds 180 characters.
- `homepage.published_time` and `homepage.modified_time` are required valid `YYYY-MM-DD` dates; `homepage.updated_time` is a required ISO 8601 date-time with timezone (for example `2026-12-29T15:30:36+00:00` or `...Z`). They render on the homepage as `article:published_time`, `article:modified_time` and `og:updated_time`, and also feed `WebPage.datePublished`/`dateModified` and the homepage sitemap `<lastmod>`.
- `popunder` and `histats` each have `enabled`, `placement` and `code`. The multi-line `code: |` block scalar accepts raw HTML/JavaScript (`<script>`, `<noscript>`, etc.) exactly as supplied by the network.
- Scripts are **disabled by default**. When `enabled: true`, `code` must contain real content; an empty block or comment-only placeholder fails validation.
- A disabled `popunder`/`histats` block may keep pre-filled code safely: it is validated but not injected.
- `custom_scripts.head`, `custom_scripts.body_start` and `custom_scripts.body_end` are optional extra raw snippets (for example a cookie consent banner or verification meta tag). Any non-empty, non-comment snippet is injected; comment-only placeholders are ignored.
- `STREAMEAST_SETTINGS_FILE` can point at an alternate YAML file for verification builds without touching the committed settings.

### What changes automatically

| Area | Derived from `site.settings.yml` |
|---|---|
| `public/CNAME` → `dist/CNAME` | `domain` |
| `public/robots.txt` | `Sitemap: https://<domain>/sitemap.xml` |
| Astro/Astro config | `site: https://<domain>` |
| Canonical URLs | homepage, league, match, schedule, legal and all other pages |
| Homepage SEO metadata | `<title>`, meta description, `og:title`/`og:description`, `twitter:title`/`twitter:description`, `WebPage.name`/`description` |
| Homepage article/update times | `article:published_time`, `article:modified_time`, `og:updated_time`, `WebPage.datePublished`/`dateModified`, homepage sitemap `<lastmod>` |
| Schema JSON-LD | Organization `@id`/`url`/`logo`/`email`, WebSite, WebPage, BreadcrumbList, SportsEvent, Person URLs |
| Open Graph / Twitter | `og:url`, absolute image URLs and metadata |
| `sitemap.xml` | every `<loc>` and lastmod/canonical host |
| Privacy page | domain text, contact email and conditional ads/tracking disclosures |
| Source config | `src/generated/site.json` (safe values + flags) and `src/generated/scripts.json` (server-only raw snippets) |
| Build audits and tests | `scripts/postbuild.mjs`, `scripts/validate-site.mjs` and `tests/format.test.ts` read the active settings instead of hardcoded `example.com`; `validate-site.mjs` also enforces exact homepage title, description, OG/Twitter, article/update times and WebPage schema dates |

Generated files are build outputs and are listed in `.gitignore` — never edit them by hand:

- `public/CNAME`
- `public/robots.txt`
- `src/generated/site.json`
- `src/generated/scripts.json`

### Changing the domain

1. Edit `domain` in `site.settings.yml` (and `contact_email` if needed).
2. Commit and push to `main` (or run `npm run build` locally / trigger **Run workflow**).
3. The sync step regenerates CNAME, robots.txt, config and sitemap; the build then verifies canonicals, schema, Open Graph URLs, privacy text and sitemap URLs all use the new origin.
4. External steps that repository code cannot perform:
   - point DNS at GitHub Pages (apex `A` records or `www` CNAME);
   - set/verify the custom domain in **GitHub Settings → Pages** and enable **Enforce HTTPS**;
   - add the new domain in Google Search Console / Bing Webmaster Tools and submit `https://<domain>/sitemap.xml`.

### Changing homepage title, meta description or dates

Edit the `homepage` block in `site.settings.yml`, commit and push (or run `npm run build` locally). `settings:sync` validates the text and dates, then the homepage `<title>`, meta description, Open Graph/Twitter tags, `article:published_time`, `article:modified_time`, `og:updated_time`, `WebPage` schema dates and sitemap lastmod all update automatically. No source files need editing.

### Script injection and privacy

- `src/layouts/BaseLayout.astro` is the single injection point. Enabled snippets render server-side with Astro's `set:html` in the exact raw form at build time — on the homepage, league pages, match pages, schedules, `/watch/`, search, About, Contact, legal pages and 404 (every page that uses `BaseLayout`). They are **not** placed in client JavaScript bundles.
- Placements: `head` → just before `</head>`; `body_start` → immediately after `<body>`; `body_end` → after the footer, before `</body>`. The default `body_end` avoids blocking first paint.
- Order within a placement: pop-under, then Histats, then `custom_scripts` for that placement.
- `scripts/postbuild.mjs` fails the build if any enabled snippet is missing from any rendered page, appears outside its placement, a disabled/placeholder snippet leaks into the HTML, or a snippet leaks into `_astro/*.js`.
- **Privacy Policy is conditional.** When Histats and/or pop-under/other scripts are enabled, the page discloses Histats analytics, pop-under/display advertising, additional third-party tools, cookie/consent controls and the third-party services in use; the old “no advertising cookies/analytics scripts” wording is shown only while everything is disabled. Review `/privacy/` and `/terms/` with a qualified lawyer before enabling ads or tracking.
- **Compliance:** if you enable pop-under ads, Histats or other tracking scripts, make sure the setup meets applicable privacy/consent laws (for example GDPR/ePrivacy or US state laws). Add a consent management platform through `custom_scripts.head` if required for your traffic. You are responsible for the ad network's content and behavior.
- **Performance:** third-party scripts add requests and can reduce Lighthouse/Core Web Vitals scores. The README number below was measured with all scripts disabled; re-measure after enabling any script, prefer `body_end`/`body_start` over `head`, and avoid blocking snippets.

---

## Project structure

```text
site.settings.yml               Single editable source of truth for domain, email, homepage title/meta/dates, ads, tracking and custom scripts
public/
  CNAME                         GitHub Pages custom domain (generated from site.settings.yml; gitignored)
  robots.txt                    Sitemap URL + crawl rules (generated; gitignored)
  images/                       Brand logo/mark, OG placeholder, profile placeholder
  favicon.ico, favicon-*.png    Multi-resolution browser favicons
  apple-touch-icon.png          180px iOS home-screen icon
  android-chrome-*.png          PWA manifest icons (192px + 512px)
  site.webmanifest              App name, colors and icon list
  logos/leagues/                Local WebP league/sport marks
  logos/teams/                  Local WebP team logos (287 files)
  data/teams.json               Alias -> local team logo path map used by the browser refresh
  fonts/                        Self-hosted Inter + Barlow Condensed WOFF2 files
src/
  components/                   Header, Footer, Breadcrumbs, LeagueGrid, ScheduleBoard, Player
  data/home-article.json        Permanent, committed, word-for-word homepage article (canonical source)
  data/last-good.json           Committed ReedStreams snapshot (fallback + test fixture)
  data/teams.json               Alias map used at build time
  layouts/                      BaseLayout (SEO + script injection), LegalLayout
  lib/                          API normalization, classification, schema, sitemap helpers, site config
  generated/                    Generated settings JSON (gitignored; created by settings:sync)
  pages/                        index, league/[slug], matches/[slug], watch (live fallback), schedule, live, upcoming...
  scripts/                      Browser scripts for schedule refresh, player and search
  styles/global.css             Complete design system and responsive styles
scripts/
  lib/settings.mjs              YAML loader, normalization/validation, generated-file builders
  prepare-settings.mjs          settings:sync / settings:check command
  sync-logos.py                 Builds local league + team WebP library
  make-brand-assets.mjs         Generates brand logo/favicons/app icons from my-logo.png, category icons, OG and profile placeholders
  update-snapshot.mjs           Refreshes src/data/last-good.json
  postbuild.mjs                 Sitemap, script-injection + output guardrails
  validate-site.mjs             Full static-site audit (schema, links, H1s, article)
  qa-visual.mjs / qa-functional.mjs  Optional local browser smoke tests
tests/                          Vitest suites (96 tests, including settings validation)
.github/workflows/deploy.yml    Sync settings + Pages build + 15-minute scheduled rebuild + deploy
```

---

## How the data and match pages work

**ReedStreams endpoints used**

- Schedule feed: `https://reedstreams.pk/api/matches/all` with fallback `https://reedstreams.st/api/matches/all`
- Stream resolution (only after clicking “Watch stream”): `/api/stream/{source}/{id}` on the same origins

**Build time**

1. The build fetches the live feed (15s timeout per origin).
2. If both origins fail, it falls back to `src/data/last-good.json` and logs a warning instead of breaking the deployment.
3. Records are normalized in `src/lib/normalize.ts`: text is cleaned, sources are validated/deduplicated/sorted, API image fields are discarded, and events are mapped to exactly one fixed league page in `src/lib/classify.ts`.
4. Every match gets a static page at `/matches/YYYY-MM-DD-{slug}/`, where the date is the US Eastern calendar date and the slug is derived from the event ID using ASCII-only characters.
5. The sitemap and `/data/matches.json` + `/data/search-index.json` are generated from the same data.

**Build-independent fallback (late additions, reschedules, failed/delayed builds)**

- The build writes `/data/built-matches.json`: the manifest of `/matches/.../` pages that physically exist in that deployment.
- On a browser refresh, cards for matches in the manifest link to their canonical static pages. New matches, rescheduled matches, or any refresh where the manifest cannot be loaded link to `/watch/?id=<event-id>` instead.
- `/watch/` is a noindex utility page that reads the live feed (with snapshot fallback), renders the match header + player client-side, and resolves servers on demand. If a later build has already created the permanent page, `/watch/` redirects there automatically.
- If someone follows an old/bookmarked `/matches/.../` URL before its page has been built, GitHub Pages serves `404.html`. Its script checks the live feed and snapshot; when the match is found it forwards to `/watch/?id=...`, which then lands on the permanent page after a successful build.
- Consequently, an existing static match page keeps working during a failed build, and a newly added live match is reachable within the 45-second browser refresh even if no build has run yet. Its indexable `/matches/.../` page and sitemap entry are still created by the next successful build.

**Browser time**

- Schedule boards poll the feed every 45 seconds while the tab is visible, re-render cards, update counts and countdowns, and keep the last view if the feed is unavailable.
- Nothing is requested from a stream provider until the visitor presses **Watch stream**. The player resolves all sources concurrently, lists each server, loads the first in the iframe and lets the visitor switch servers or reload.
- The score is hidden for upcoming matches (the feed may include a placeholder `0–0`); live/finished matches show scores when supplied.

**Team and league logos**

- No ReedStreams logo, badge or poster URL is rendered or fetched. `teamA`/`teamB` logos come from the local alias map and `/logos/teams/*.webp`.
- `scripts/sync-logos.py` builds the library from ESPN’s public team directories and the official league marks. It covers all 32 NFL, 30 NBA, 32 NHL, 30 MLB, 15 WNBA, 10 NBL teams plus every college and soccer team currently in the feed. Unknown future teams fall back automatically to a clean initials badge (never a broken image).
- After adding teams to the feed, run:

```bash
npm run snapshot:update
python scripts/sync-logos.py
npm test
```

- League names, team names and logos are trademarks of their respective owners and are used here for identification. Confirm that your use is acceptable for your jurisdiction before launch.

---

## Updating content

### Homepage article

The homepage article is stored permanently in **`src/data/home-article.json`**, which is committed to the repository and imported at build time. No `.docx` file is required for local development, CI or GitHub Pages.

- The full article is rendered into the static `dist/index.html` during every build; it is not fetched from an API or loaded by client-side JavaScript.
- `src/lib/article.ts` turns the JSON blocks into semantic HTML: headings, paragraphs, lists, the two-column table and the FAQ cards.
- The **StreamEast V2 Features** list is rendered as a dedicated `<section>` with an H2, two-column icon cards (single column on small screens), an H3 heading for each feature lead-in and an inline SVG icon from `src/lib/feature-icons.ts`. The colon after each lead-in stays in the text, so the word-for-word article baseline remains exact.
- Brand casing is normalized throughout the article and metadata: every brand mention uses **StreamEast** (including written website references such as `StreamEast.com`). Technical identifiers that are intentionally lowercase or uppercase — asset filenames like `streameast-logo.png`, anchor IDs like `#streameast-v2-features`, the npm package name, and `STREAMEAST_OFFLINE` — keep their conventional casing.
- The homepage title, meta description and article/update dates are configured in `site.settings.yml` under `homepage` — not in `home-article.json`. The homepage hero uses the eyebrow **StreamEast V2 · Live sports hub**, H1 **StreamEast – Free Live Sports Streaming**, and the intro: “StreamEast is your destination for free live sports streaming. Watch NFL, NBA, MLB, UFC, soccer, and college sports in HD. No sign-up, no registration, no subscriptions. Just choose your game, pick a stream, and enjoy the action.”
- `src/lib/hero-title.ts` splits the H1 after **“Free”** so every screen uses the intentional two-line break **“StreamEast – Free” / “Live Sports Streaming”** instead of wrapping the dash or leaving “Streaming” alone on a third line. Mobile font scaling is tuned so both lines fit from 280 px upward.
- Editorial brief lines are not published. The visible article starts at **About StreamEast Original Website**, with old-domain hyperlinks unwrapped to plain text. Beyond the approved brand casing, H1/intro copy and sentence-start capitalization, the protected baseline keeps the article wording and punctuation fixed; tests reject any heading or sentence starting with a lowercase letter.
- `tests/article.test.ts` verifies the rendered article word-for-word against the committed baseline `tests/fixtures/article-text.txt`.
- `scripts/validate-site.mjs` additionally extracts the complete article from the built `dist/index.html` and fails the production build if even one character differs from that baseline.
- `tests/fixtures/article-text.txt` protects the article from accidental edits; do not modify either file unless you intend to change the article text.

`Streameast Article.docx` is only an optional local backup (the literal filename is unchanged) and is ignored by Git through `.gitignore` (`*.docx`). The homepage SEO title, meta description and article/update dates live in `site.settings.yml` under `homepage` and keep canonical **StreamEast** brand casing; changing them there updates `<title>`, meta description, Open Graph/Twitter, `WebPage` schema, `article:published_time`, `article:modified_time`, `og:updated_time` and the homepage sitemap `<lastmod>` after the next sync/build.

### Homepage search suggestions

The hero search is an ARIA combobox powered by the static `/data/search-index.json` (generated from the current feed on every build). The index is fetched lazily on focus/input, so it does not affect initial page load. Suggestions update as you type (70ms debounce), show up to 6 leagues/matches with local logos, support `↑`/`↓`, `Enter` (open the active suggestion, or submit to `/search/?q=` when none is active), `Escape`, and click-outside. Matching uses folded (accent-insensitive) word prefixes so `ars` finds Arsenal without matching “bears” or “cougars”, while symbols such as `a&m` and queries like `atletico` still resolve. Search logic lives in `src/lib/search-index.ts` and is shared with the dedicated search page.

### League pages

League names, titles, descriptions, intros, facts, FAQs, aliases and logos live in `src/lib/leagues.ts`. Canonical routes are:

```text
/league/nfl/       /league/nba/       /league/nhl/       /league/mlb/
/league/cfb/       /league/soccer/    /league/ufc-mma/   /league/boxing/
/league/wwe/       /league/f1/        /league/wnba/      /league/ncaab/
/league/aew/       /league/golf/      /league/tennis/    /league/other/
```

Alias redirects (noindex, canonical to the target, excluded from the sitemap): `ncaaf`, `college-football`, `ncaa`, `football` → `cfb`; `ufc`, `mma` → `ufc-mma`; `formula-1`, `formula-one`, `motorsports` → `f1`; `college-basketball` → `ncaab`; `awe` → `aew` (AEW, not “AWE”). GitHub Pages cannot issue HTTP 301s by itself, so aliases are static meta-refresh pages; put Cloudflare in front if true 301s are required.

### Brand logo, favicons and placeholder images

`my-logo.png` in the project root is the source design for the StreamEast logo (1254 × 1254 PNG). Run the asset generator after changing it:

```bash
node scripts/make-brand-assets.mjs
```

The script reads `my-logo.png` once and produces every web asset locally — no external logo service is involved:

| Output | Size / format | Used for |
|---|---|---|
| `public/images/streameast-logo.png` | 512 × 512 PNG, uncropped master | Organization JSON-LD logo |
| `public/images/streameast-mark.webp` | 128 × 128 WebP, tighter SE crop | Footer brand mark (the header uses the StreamEast text wordmark alone) |
| `public/favicon.ico` | 16, 32, 48 and 64 px PNG-compressed layers | Browser tab / bookmark fallback |
| `public/favicon-16x16.png`, `public/favicon-32x32.png` | 16 px and 32 px PNG | Modern browser favicons |
| `public/apple-touch-icon.png` | 180 × 180 opaque PNG | iOS home screen |
| `public/android-chrome-192x192.png`, `public/android-chrome-512x512.png` | 192 px and 512 px PNG | `site.webmanifest` app icons |
| `public/images/og-default.jpg` | 1200 × 600 JPEG | Default Open Graph / Twitter image (custom StreamEast sports collage; a 1200 × 600 placeholder is generated only when the file is missing or `--force-og` is passed) |

Favicons and small marks use a slightly tighter square crop of the same white-SE artwork so it stays legible at 16–32 px; the Organization logo stays uncropped. Old generated files (`streameast-mark.svg`, `streameast-logo-256.png`) were removed and all pages now reference the new assets with cache-busting `?v=2` favicon links.

Two placeholders can still be replaced independently without touching the logo:

| File | Recommended specs | Current state |
|---|---|---|
| `public/images/camron-pfannerstill.webp` | 800 × 800 WebP headshot, under ~120 KB | Generated silhouette placeholder labelled “PROFILE PHOTO” |
| `public/images/og-default.jpg` | 1200 × 600 JPEG (1.91:1), important content centred | Custom StreamEast sports collage (preserved by the asset generator) |

**Existing profile and OG images are never overwritten** by `node scripts/make-brand-assets.mjs`; the script keeps `public/images/camron-pfannerstill.webp` and `public/images/og-default.jpg` if they already exist. Only pass `--force-profile` or `--force-og` when you deliberately want to recreate a placeholder (for example, `node scripts/make-brand-assets.mjs --force-og` after changing the logo). After replacing either image, run `npm run build`.

---

## SEO implementation

All URLs below use `https://<domain>` from `site.settings.yml`; the configured production domain is `https://streameast.directory`. Change the YAML file and the values update everywhere automatically.

- **Canonicals:** every page self-references `https://<domain>/.../` with a trailing slash, except static files. The homepage canonical is `https://<domain>/`.
- **Titles/descriptions:** unique per page. League titles are under 70 characters; match titles automatically shorten to fit 70 while keeping `| StreamEast`.
- **Homepage:** supplied title/H1/description, Organization + WebSite + WebPage JSON-LD, WebSite SearchAction pointing at `/search/?q=`.
- **League pages:** CollectionPage + ItemList + BreadcrumbList (Home → Leagues → League).
- **Match pages:** WebPage + SportsEvent + BreadcrumbList (Home → Leagues → League → Match). No fake offers, venues, scores or broadcast claims. Pages older than the feed disappear on the next build, so no stale match URLs stay in the sitemap.
- **League directory:** `/league/` hub page so breadcrumb hierarchy matches the URL folders.
- **Site-wide Organization:** `@id` = `https://<domain>/#organization`, absolute logo URL, email from `site.settings.yml`, contact point and the two real community links (Telegram + Discord). No unverified social profiles.
- **About/EEAT:** `/about/` has a ProfilePage + Person graph for Camron Pfannerstill, a real short biography, expertise topics, editorial standards section, corrections route and contact details. Sensitive records supplied in chat (SSN, exact address, coordinates, date of birth, gender) are deliberately **not** published or put into schema.
- **Sitemap:** generated by `src/pages/sitemap.xml.ts` on every build; only canonical, indexable URLs. `/search/`, `/404.html`, `/data/*`, alias redirects and expired matches are excluded. URLs are ASCII-only, XML-escaped, deduplicated and checked against built files.
- **robots.txt:** allows the site, disallows `/search/` and `/data/`, references the sitemap.
- **Noindex:** only `/search/` (SearchResultsPage), `404.html` and alias redirects. Match pages are indexable.
- **Analytics, ad pixels and third-party scripts** are off by default. Nothing is injected while `popunder.enabled` and `histats.enabled` are false and `custom_scripts` is empty. Any script you enable in `site.settings.yml` is injected sitewide at build time (see [Site settings](#site-settings-sitesettingsyml)), checked by post-build audits, and disclosed conditionally on `/privacy/`.

Nothing in on-page SEO guarantees a #1 ranking. After launch, verify the domain in Google Search Console and Bing Webmaster Tools, submit `https://<domain>/sitemap.xml`, and build real mentions/backlinks for the StreamEast brand.

---

## GitHub Pages deployment

1. Push this repository to GitHub (`main` branch).
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
3. Set `domain` in `site.settings.yml` to the exact custom host (for example `example.com` or `www.example.com`) and configure DNS in your DNS provider:
   - Apex `A` records to GitHub Pages IPs: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - Optional `www` CNAME to `<username>.github.io`
   - Wait for DNS, then in **Settings → Pages** enter the same custom domain and enable **Enforce HTTPS**.
4. The workflow in `.github/workflows/deploy.yml` runs `npm ci`, then `npm run settings:sync` (validate YAML and regenerate CNAME, robots.txt, generated config), `npm run check`, `npm test` and `npm run build` (Astro build, postbuild sitemap/script-injection guardrails, full static-site audit and word-for-word homepage article comparison). It needs no `.docx` file. It is triggered on every push to `main` (including commits that only edit `site.settings.yml`), every 15 minutes (`cron: */15 * * * *`) and manually via **Run workflow**.
5. If `site.settings.yml` is invalid, the sync step fails before check/build/deploy, so the previous live deployment stays untouched.
6. Scheduled workflows can be delayed by GitHub and may be disabled after long periods without repository activity. If the 15-minute cadence is essential, use an external cron service to call the workflow’s `workflow_dispatch` endpoint. Live data on open schedule pages still refreshes every 45 seconds independent of builds.

**When changing the domain**, edit only `domain` (and `contact_email` if needed) in `site.settings.yml`, commit and push. CNAME, robots.txt, canonicals, schema, Open Graph/Twitter URLs, sitemap, privacy text and tests update automatically. DNS records, the GitHub Pages custom-domain setting/HTTPS and Search Console submission remain manual external steps as described above.

---

## Legal, privacy and launch checklist

Before going live:

- [ ] Set `domain`, `contact_email` and the `homepage` title/meta description/article dates in `site.settings.yml` (no code edits needed). Run `npm run settings:sync` or push to `main`.
- [ ] Configure DNS and **Settings → Pages** for the new domain, enable **Enforce HTTPS**, and submit `https://<domain>/sitemap.xml` in Search Console / Bing Webmaster Tools.
- [ ] Replace the profile and OG placeholders; confirm Camron consents to the published bio and photo.
- [ ] Verify the Telegram channel and Discord invite from the real domain. (Discord invite was live during development.)
- [ ] Leave `popunder`, `histats` and `custom_scripts` disabled until you are ready to enable them. When you do, paste the network's exact code, choose placements, confirm `/privacy/` disclosures match what is actually loaded, and add a consent tool (for example through `custom_scripts.head`) if required for your visitors.
- [ ] Have a qualified lawyer review `/privacy/`, `/dmca/` and `/terms/`. They are plain-language templates, not legal advice.
- [ ] Register a DMCA designated agent with the U.S. Copyright Office if you want safe-harbor protection, and add the agent’s name, postal address and email to the DMCA page. The page currently uses `contact_email` from `site.settings.yml` as the notice contact and intentionally does not invent a postal address.
- [ ] Check that embedded stream sources and their use comply with copyright and local law in the regions you serve.
- [ ] Test rich results with the Rich Results Test.

---

## Manual browser QA

With `dist/` built and served locally on port 4321:

```bash
python -m http.server 4321 --bind 127.0.0.1 --directory dist
node scripts/qa-visual.mjs C:/path/to/screenshots
node scripts/qa-functional.mjs
```

These scripts expect Chrome at `C:/Program Files/Google/Chrome/Application/chrome.exe`. They check desktop and mobile layout, horizontal overflow, console errors, broken images, filters, search, live API refresh and on-demand player resolution. They are optional; CI runs `npm run check`, `npm test` and `npm run build` (which includes postbuild and static-site audits).

Local Lighthouse 13 mobile run against the static build (uncached local HTTP server): homepage **100 Performance / 100 Accessibility / 100 Best Practices / 100 SEO** (LCP 1.4 s, CLS 0); NBA league page **99 Performance / 100 Accessibility / 100 Best Practices / 100 SEO** (LCP 1.3 s, CLS 0). Re-measure after replacing images or adding scripts.

## Notes

- `src/data/last-good.json` and team logo files are committed so builds and tests work even when third-party services are unavailable.
- The legacy `Desktop/Streameast` folder is not referenced by the build. Do not copy its exposed GitHub token or its `/dq-admin/` asset paths into this project.
- No `functions/` directory is required; the player is a static page with client-side stream resolution.
