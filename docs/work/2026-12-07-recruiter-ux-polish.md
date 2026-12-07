# Talentio: recruiter UX and public page polish

Started 2026-12-07. Starting HEAD: `233b8694ea174fb2d2c99af147a4ebb741bd945e`.
Dirty at start: `talentio_logo.svg` deleted (pre-existing, unrelated, preserved).

Route: design-orchestrator `polish-existing-ui` (Visual Polish) with Guardian
`change`/`fix`. Mode: Improve — targeted changes inside the existing Console
identity (graphite ground, navy primary, Inter + Atkinson Hyperlegible Mono,
concentric corners, one 40px control height).

## Requested behaviour

1. `/recruiter` listing cards: text sits too close to the card edge.
2. Edit form: weak padding, and a large empty column on the right.
3. `Add requirement` puts `Weight:` beside the buttons; it belongs above them.
   Same for `Type:` on screening questions.
4. A listing can be archived.
5. The listing card's `Applications` button opens the kanban instead of the list.
6. All Applications: box padding, type hierarchy, buttons and dropdown read as
   amateurish, in both list and card view.
7. The public board sentence "Explore open roles and find your next opportunity.
   Every application is reviewed thoughtfully." is not editable, and a board
   image cannot be set.
8. The public job page's type sizes and hierarchy are unbalanced.

## Preserved rules

- AGENTS.md controls: one 40px height, no `h-*`/`px-*`/`py-*`/`p-*`/`rounded-*`
  on a control, no `size="sm"`/`"lg"`/`compact` (`tests/controls.test.ts`).
- AGENTS.md corners: surfaces `box` 24/16, nested `box-in`, controls `inner`,
  `--padding` equals the real padding.
- Tenant isolation: every query stays scoped by `tenantId`, recruiters only see
  their own listings.
- Existing published/unpublished semantics and the public board's
  `isActive: true` filter.
- No narrative comments added; existing comments untouched outside changed scope.

## Non-goals

No new visual identity, no dependency, no change to the scoring model, no
migration of existing rows beyond the additive archive column.

## Verification

Second session, 2026-12-07 (after the run that failed on image input). No
screenshots were read: the model endpoint rejects image input here, so visual
checks are measured with CDP (`getBoundingClientRect`, computed styles) and
the recruiter pages are NOT VERIFIED (see below).

### Status per request

| # | Request | Code | Verified |
|---|---|---|---|
| 1 | Listing card text too close to edge | `Card` `[--padding:1.25rem] [--outer-radius:1.75rem]` (20px, 7px inside) | NOT VERIFIED, needs login |
| 2 | Edit form padding, air to the right | `max-w-3xl` removed, `[--padding:1.5rem]`, title and location side by side from md | NOT VERIFIED, needs login |
| 3 | Weight / Type labels above the buttons | label above the group (`RequirementsEditor`, question Type in `JobListingsSection`) | code read, NOT VERIFIED |
| 4 | Archive listings | `archivedAt` migration, PATCH `{archived}`, `publicJobWhere` on every public query | code and DB checked, NOT VERIFIED in UI |
| 5 | Applications opens kanban | card button goes to `/recruiter/all?job=<id>` | code read, NOT VERIFIED |
| 6 | All Applications: padding, type, buttons, dropdown | table 20px first/last gutter, uppercase small headers, 14px semibold names, chevron on `NativeSelect` (`select-chevron`), outline assessment buttons, card sections `px-5`, uppercase labels | NOT VERIFIED, needs login |
| 7 | Board sentence and image editable in Company settings | `heroHeadline`, `heroImageUrl`, BrandingSection in `/admin` | board MEASURED (stored headline and 288px image render); admin UI NOT VERIFIED |
| 8 | Public job page type hierarchy | section h2 one style (`text-xl font-semibold`, also inside `prose`), requirement text 14px, Upload/Write as `Button` (was raw buttons at 12px) | MEASURED |

### Changes in this session

- `lib/tenant.ts`: `heroImageUrl` (up to ~500 KB data URL) removed from
  `getActiveTenant`, which runs on every signed-in request. It is now read only
  in `app/admin/page.tsx`.
- `app/globals.css`: `@utility select-chevron`. `components/ui/native-select.tsx`
  uses `ps-3 pe-9` and the chevron.
- `app/recruiter/JobListingsSection.tsx`, `app/recruiter/all/ApplicationsTable.tsx`,
  `components/applicants/applicant-card.tsx`, `components/requirement-pills.tsx`,
  `app/t/[slug]/jobs/[jobSlug]/ApplyForm.tsx`.

### Commands and results

- `rtk pnpm typecheck`: no errors.
- `node --import tsx --test tests/controls.test.ts`: 2 pass.
- `rtk pnpm check` (lint, typecheck, test): 90 tests pass, exit clean.
- `sqlite3 dev.db`: `Job.archivedAt`, `Tenant.heroHeadline`, `Tenant.heroImageUrl`
  present; `_prisma_migrations` has `20261207000001_job_archive` and
  `20261207000002_tenant_board_hero`. No migration run was needed.
- Public job page, 1440px: h1 30/700, section h2 20/600 (was 24 and 14 in one
  page), requirement text 14px (was 12), Upload/Write 14px at 40px high (were
  12px raw buttons).
- Public job page, 390px: no horizontal overflow, controls 40px high.
- Public board, 1440px: hero image 288px high, headline from the database.
- Override check (CDP, public job page): the form card with
  `[--padding:1.25rem] [--outer-radius:1.75rem]` goes from 16px to 20px padding
  and 24px to 28px radius (7px inside, concentric). A `NativeSelect` with the
  final class string: `appearance: none`, chevron `url(...)`, 36px right
  padding, 12px left, 40px high. Both behave as the classes say.
- Seed (`pnpm db:seed`) was not run. With no `.env` admin in `dev.db` it would
  create a new admin and then fail on the sample job id that already exists.
- Console: one hydration error on public pages (cookie banner). It was there
  before these changes and was not investigated.

### Not verified and why

- `/recruiter/*` and `/admin` need a signed-in session. The local `.env` seed
  admin (`SEED_ADMIN_EMAIL`) does not exist in `dev.db`. The only local user,
  `admin@vekt.local`, has a password I do not have. I did not reset credentials
  or forge a session.
- Pixel checks: none, because screenshots cannot be read in this session.

### Round 1 next (superseded)

1. Give a local password for `admin@vekt.local`, or approve a local dev session
   minted from `AUTH_SECRET` (no database write). Then measure items 1, 2, 5, 6,
   7 and the archive flow.
2. Round 1 was deployed to production at 11:35 on 2026-12-07 via Tailscale
   (`deploy/deploy.sh ops@100.96.76.44`), with a database backup and the two
   additive migrations applied. The container came up healthy.

## Round 2: layout, status control, header, board image

Round 1 is in production. Round 2 is uncommitted and not deployed.

### Requested behaviour

1. The applicant page (`/recruiter/applications/[id]`) is narrower than the other recruiter pages.
2. The score accent on applicant cards belongs on the left edge, not the top.
3. The status dropdown shows "Change status" instead of the current status.
4. The collapsed (icon) sidebar wastes vertical space at the top.
5. The top header should show which page you are on.
6. One menu item belongs at the bottom of the nav column, styled like Matchlab.
7. Board image uploads up to 10 MB, resized for each screen size, converted to
   WebP, with the original deleted.

Matchlab reference: `matchlab/client/src/components/NewLayout.jsx` (bottom
section: divider line, links in the same item style as the nav).

### Status per request

| # | Request | Code | Verified |
|---|---|---|---|
| 1 | Applicant page width | `components/applicants/applicant-view.tsx` main `max-w-5xl` (was `max-w-4xl`) | code read, NOT VERIFIED in browser |
| 2 | Accent on the left | `components/applicants/applicant-card.tsx` `borderLeft` instead of `borderTop` | code read |
| 3 | "Change status" placeholder | `ApplicationsTable.tsx` `StageSelect` and `applicant-view.tsx`: `value=""`, disabled first option "Change status", a stage is moved only when it differs. The list view keeps the current stage as a Badge beside the select, and a success toast confirms a move. The detail page already toasts. `StageSelect` no longer keeps its own stage state | typecheck, code read |
| 4 | Collapsed sidebar wastes space | `components/app-sidebar.tsx`: `SidebarHeader` hidden in icon mode, so the brand block takes no space when collapsed. `SidebarTrigger` in the top bar is `md:hidden`; on desktop the collapse control is the foot item (see 6) | code read, NOT VERIFIED |
| 5 | Header shows the page | new `components/layout/app-section-title.tsx` (icon + section name) in `authenticated-layout.tsx`; names come from `lib/app-nav.ts` | code read, NOT VERIFIED |
| 6 | Bottom menu item | Matchlab's nav column ends with a collapse toggle ("Dölj meny", `PanelRightOpen`/`PanelRightClose`) under a divider. The sidebar foot now has a collapse/expand button under a `SidebarSeparator`, below the account menu. Settings stays where it was in the nav | code read, NOT VERIFIED |
| 7 | Board image: 10 MB, responsive WebP, original deleted | see below | 8 unit tests pass, build passes, NOT VERIFIED in browser or Docker |

### Board image pipeline (item 7)

- `POST /api/tenant/hero-image` (multipart `file`, admin only): rejects over
  10 MB with 413, decodes with sharp, applies EXIF orientation, strips metadata
  (including GPS), writes `640 / 1280 / 1920 / 2560` px WebP at quality 80
  (no enlargement), stores `/media/<32 hex>` on the tenant, then removes the
  previous files.
- `DELETE /api/tenant/hero-image`: clears the image and removes its files.
- The original is held in memory only and never written to disk.
- `GET /media/<key>/<width>.webp`: public, validated key and width,
  `Cache-Control: public, max-age=31536000, immutable`.
- Board: `<img srcSet sizes="100vw">`. Legacy `data:` values still render as before.
- `PATCH /api/tenant` no longer accepts `heroImageUrl`; the branding Save button
  does not send it. The upload saves at once.
- Files: `lib/hero-image.ts` (client-safe), `lib/hero-image.server.ts`,
  `app/api/tenant/hero-image/route.ts`, `app/media/[key]/[file]/route.ts`,
  `app/admin/components/BrandingSection.tsx`, `components/job-board.tsx`,
  `next.config.ts` (`sharp` as a server external package).
- Accepted: PNG, JPEG, WebP, GIF, AVIF (raster). SVG is no longer accepted for
  the board image.
- The company logo is unchanged: a data URL, 500 KB.

### Decisions taken without asking

- Item 6: read as the collapse toggle at the bottom of Matchlab's nav column
  (`matchlab/client/src/components/NewLayout.jsx`, the bottom section that ends
  with "Dölj meny"). That reading also explains item 4: the control moves from
  the top bar to the foot on desktop. The top-bar trigger stays for mobile
  (`md:hidden`), because the mobile sidebar is a sheet that needs it. Labels are
  English, as the rest of the app. The first pass had put Settings at the foot;
  that was reverted.
- Item 5: the header shows the section name, not the page's own title, so a page
  does not have two `h1` elements.
- Item 7: the upload is saved at once so "Save branding" does not carry the image.

### Dependency

- `sharp@0.34.5` (exact pin) added to `package.json`. 0.34.5 is already the
  binary family in the lockfile, so the lockfile diff is 5 lines. Trying
  0.35.6 pulled in a new `@img/sharp-*` tree and rewrote peer contexts across
  Next and other packages; that attempt was reverted.
- Docker: the runtime is `node:22-alpine` (musl). The `@img/sharp-linuxmusl-x64`
  binary must load there. `docker build -t talentio-sharp-check .` succeeded
  locally (exit 0, 32 s). Checked on the server after deploy: inside the running
  `talentio-app` container, `require("sharp")` loads and encodes a 64 px image to
  WebP (82 bytes). Closed.

### Commands and results

- `rtk pnpm check`: lint passes, typecheck passes after one fix (a leftover
  `setStage` in `StageSelect`), 98 tests pass. Final run, after the sidebar and
  table fixes: exit 0, 98 of 98 pass.
- `pnpm exec tsx --test tests/hero-image.test.ts`: 8 of 8 pass. Covers: variants
  per width, no enlargement, EXIF orientation, non-image rejected, removal,
  key and width validation.
- `rtk pnpm build`: succeeds. `/media/[key]/[file]` and
  `/api/tenant/hero-image` appear in the route list.
- Deploy to `ops@100.96.76.44` (Tailscale), 2026-12-07 15:08 to about 15:20 local
  time. Backup first: `data/backups/app-20261207-150844.db`. `deploy/deploy.sh`
  exit 0; `talentio:current` is the new image; `talentio:previous` is round 1's
  image (rollback target).
- After deploy: `talentio-app` healthy; `curl https://talentio.cloud/login` 200;
  `https://talentio.cloud/t/talentio-test` 200 with the legacy logo as a data URL;
  DB has `Tenant.heroHeadline`, `Tenant.heroImageUrl` and `Job.archivedAt`;
  `/media/<bad key>/1280.webp` returns 404; sharp works in the container.
- Round 2 added no migration. Both 2026-12-07 migrations
  (`20261207000001_job_archive`, `20261207000002_tenant_board_hero`) were applied by
  round 1's deploy at 11:35 CET; the log line "No pending migrations" on round 2 is
  therefore expected. No tenant has a board image, so the new upload path is not
  exercised on production yet.
- Production runs an uncommitted working tree (rounds 1 and 2). Git does not match
  what is live until the changes are committed.

### Not verified and why

- Items 1, 2, 3, 4, 5, 6 and the upload UI: need a signed-in session. No local
  login (see round 1). Nothing was measured in a browser this round.
- `/media` against a running server: the unit tests cover the read function, not
  the HTTP route.
- The collapsed sidebar, header and bottom item in both themes.
- The live board image upload end to end (admin picks a file, `/api/tenant/hero-image`
  stores variants, the job board shows them). Needs a signed-in admin on the live site.
  No file was uploaded to production during this deploy.

### Next

1. Live check by the user: sign in on talentio.cloud, open `/admin`, upload a board
   image, then open the public job board. Check that the sidebar, header and the
   collapse button at the foot look right.
2. Confirm item 6 is the collapse toggle. If the user meant another item, say which.
3. Rollback if needed: `ssh ops@100.96.76.44`, then
   `docker tag talentio:previous talentio:current && cd /opt/talentio && docker compose up -d`.
   The new migrations are additive, so the old code runs on the migrated database.

## Round 3: hero card on the public board

Request (Swedish, with an image-generation prompt): the company image goes into
the hero section, and the logo, pill, headline, tagline and info text sit in a
frosted glass card. Palette in the prompt: warm orange and muted gray. Negatives:
low contrast, harsh shadows, clutter, bright colours, excess text, sharp edges.

- Target: the hero `<section>` in `components/job-board.tsx`, the only section
  that holds the board's image and text. The XPath given by the user,
  `/html/body/div[2]/div/div/div/section`, does not resolve in a libxml parse of
  the live page; the browser DOM may add a wrapper. Not confirmed in a browser.
- With an image: the image fills the section as a background, with a light scrim.
  Without one: the old grid, and two blobs in warm orange over the muted base.
  Only the decorative blobs changed colour; the app's primary (blue) and the
  tenant's primary colour are untouched.
- Card: `box` with `[--outer-radius:2rem] [--padding:1.5rem]` and `p-6`
  (32px radius, 24px padding, 7px inside), `bg-card/85`, `backdrop-blur-xl`
  with `-webkit-` prefix emitted by Tailwind, and `supports-backdrop-filter:bg-card/75`.
  The tagline uses `text-foreground/80` for contrast.
- The prompt's `--ar 1:1 --style raw --stylize 250` is Midjourney syntax. It was
  not run here. The user generates the image and uploads it under branding in
  `/admin`. A 1:1 image crops hard as a full-width background; 16:9 or wider fits.

Commands and results:
- `rtk pnpm check`: exit 0, 98 of 98 pass.
- `rtk pnpm build`: exit 0 (twice; the second run after fixing the supports variant).
- Emitted CSS: `supports-backdrop-filter:bg-card/75` sits inside
  `@supports ((-webkit-backdrop-filter…) or (backdrop-filter…))`. The earlier
  `supports-[backdrop-filter]:` form was not recognised by Tailwind and emitted
  an unmatched class, so it was replaced.

Not verified:
- Visual result in a browser, both themes, at phone width. No preview tools were
  requested, so none were run.
- Contrast on a real company photo. Depends on the image the organisation uploads.
- Found, not changed: `components/site-header.tsx:53` has the same broken
  `supports-[backdrop-filter]:` variant.

Next:
1. Look at `/t/<slug>` in a browser, light and dark, with and without an image.
2. Decide whether to deploy (`deploy/deploy.sh ops@100.96.76.44`) and whether to
   fix `site-header.tsx:53`.
## Round 4: alignment, control radius, info card opacity

Requested: lower the opacity of the public board info card; align the page's
left edge with the logo; make the search field match the card radius and make
every control share one radius.

- Controls: `Button`, `Input`, `NativeSelect` and `Textarea` take
  `rounded-[var(--box-radius)]` (the card radius, 24px). A 40px control renders
  as a pill. `AGENTS.md` "Corners" updated to match.
- Info card on the public board: `bg-card/85` to `bg-card/70`, and
  `supports-backdrop-filter:bg-card/75` to `/55`.
- Alignment: board, job page and footer use `max-w-6xl px-4 md:px-6`, the same
  width as the header. The brand link in the header uses `-ms-1` so the logo
  glyph sits on the content edge.

Measured (CDP, 1280px): logo 88, info card 88, list 88, footer 88. Search
input 40px high, 24px radius; card 24px; info card background alpha 0.55 with
backdrop blur. Job page: all controls 40px high and 24px radius; no overflow.
390px: logo and info card both at 16px, no horizontal overflow.
Collapsed desktop sidebar: top menu trigger `display: none`; the expand button
sits at the bottom of the sidebar (y=760 at 1280x800).

`rtk pnpm check`: exit 0, 98 tests pass. Not verified visually (only measured).

## Round 5: collapsed sidebar toggle

- Starting commit: aaef0ea. Dirty files were the round 1–4 set listed above; this round touches only:
  - `components/layout/collapsed-sidebar-trigger.tsx` (new): desktop top-bar toggle, rendered only while the sidebar is collapsed.
  - `components/layout/authenticated-layout.tsx`: renders it beside the mobile trigger.
  - `components/app-sidebar.tsx`: footer separator and expand/collapse button hidden in icon mode (`group-data-[collapsible=icon]:hidden`); visible when expanded.
- Interpretation: user answered "ja" to "should the collapsed toggle sit in the top bar?"
- `pnpm check`: exit 0 (lint, typecheck, 98 tests).
- Not verified in a browser in this round.

## Release verification (2026-12-07)

- Clean worktree `release/recruiter-polish` from `origin/main` (233b869) with the working-tree state of this session, plus the untracked `collapsed-sidebar-trigger.tsx`. Talentio logo file kept as on origin/main.
- `pnpm check`: exit 0, 98 tests.
- Smoke test on a dev server (copy of dev.db, not the main one): /recruiter, /recruiter/all, /admin, /dashboard, /t/talentio-test and the job page return 200 for the admin; banner upload returns a stored key; /media/<key>/{640,1280,1920,2560}.webp return 200 image/webp; an unknown width and a traversal path return 404; a legacy data-URL banner still renders.
- Not checked by eye in a browser in this release run.

## Round 6: sidebar toggle back in the footer

- Reverted round 5. The collapsed menu's expand/collapse button stays in the sidebar footer, visible in icon mode. The top-bar trigger is removed again; the mobile trigger is unchanged.

## Round 7: recruiter width, kanban header, board glass, brand colour

- Recruiter pages: content container max-w-5xl → max-w-7xl (five pages), so wide screens use the room and tables fit.
- Kanban column header: px-3 → px-4, py-2.5, so the stage name has room from the column edge.
- Public board glass card: bg-card/70 → bg-card/50, supports-backdrop-filter bg-card/55 → bg-card/35. "We're hiring" pill sits at the top right of the card.
- Job board headline field: textarea padding px-3 py-2.5, matching the input.
- Brand colour: one picked colour now gives a light value (darkened when too light for a white page) and a dark value (lightened when too dark for a near-black page), keeping hue and chroma. Emitted as a scoped stylesheet in components/tenant-theme.tsx, not inline variables. Tests: tests/brand-color.test.ts.
- `pnpm check`: exit 0, 105 tests (98 + 7 new).
- Browser: public board checked in a headless screenshot (pill top right). Brand stylesheet checked in the rendered HTML for light and dark values. Kanban header and the recruiter widths were not measured in a browser.
