# AlienX — architecture and maintenance contract

Read AGENTS.md and [current state](project-state.md). Exact versions belong to
package.json and the lockfile. Node >=22, npm ci, Astro/TypeScript and Cloudflare
Workers remain the stack. This is a technology showcase, not a home-control system.

## Ownership

The shared iCloud reader reuses identical recurrence expansions within one read,
bounded to 64 patterns and 20,000 retained clocks. Copies keep per-event added/excluded
dates independent. No feed data is retained across reads; timezone/count semantics
and the existing busy-calendar speed budget are unchanged.
The reader can optionally extract an amount in cents from an event description.
It discards the description. AlienX has no calendar caller or data connection.

The shared `cloudflare.config.ts` optionally declares `PLANNER_AI` and the text
`AI_ENABLED` binding when a site's `worker.plannerAi` configuration is present.
Its `enabled` value must be a boolean; false renders the explicit text `false`.
AlienX does not configure this option and receives neither binding. Declaring a
binding does not call a model, establish free-plan eligibility, accept license
terms or grant permission to send client data. Those are separate owner decisions.

Astro/Vite local development and previews disable remote bindings. The optional AI
declaration uses local development settings too; tests must never open a connection
to production bindings. Production Worker bindings are unaffected. The shared binding
test recognizes AI declarations while still requiring the exact configured set.

- src/pages/components own routes/UI; middleware owns headers and inquiry abuse
  prevention; api/inquiry.ts independently revalidates fields. Defense in depth
  is intentional, not duplicate code to remove.
- src/mail.ts owns shared mail transport; src/worker.ts preserves HTTP and
  adds scheduling. ASSETS, IMAGES, read-only UPTIME, SITE_ALERTS and mandatory INQUIRY_RATE_LIMITER
  bindings remain separate; namespace 2107100911 is reserved for this site. Astro sessions
  are disabled, so the build must not provision an unused SESSION KV namespace.
- public/site-preferences.js applies theme/motion before paint and page swaps;
  contact-security.js supplies site-specific Turnstile options and bootstrap to
  the shared public/turnstile-engine.js lifecycle.
- The homepage owns the consolidated Work, Experience, Lab and Technology customer
  journey; those former standalone routes, route classifications and exclusive
  theme selectors are retired. Requests to retired routes keep the server-declared
  error identity, including after preference application.
- The homepage opens with one scene: six chapters whose text scrolls over a point
  picture (saucer, bubbles, burrito, house, globe, alien). `public/point-shapes.js`
  owns this site's shapes and `src/images/points-*.webp` are stills made from them;
  regenerate a still when its shape changes. The scene stays dark in both themes. Below
  it are three things to operate: the cube, a container-query page sized by native radio
  buttons, and shuffling tiles. `/contact/` uses the same engine, and the chosen project
  type picks the picture; without the scene, CSS `:has()` shows the matching still.
- `AnimatedReasonCard.astro` owns the homepage's four linked Why AlienX cards.
  Their original line icons and border sweep respond to pointer hover, keyboard
  focus, or the viewport center on touch devices; the homepage configures the
  shared `public/viewport-activation.js` engine for that touch state, so the
  card itself carries no script. OS and saved reduced-motion
  preferences keep the cards usable without animation, including after Astro
  page swaps; each link has a real destination.
- The first homepage demonstration is a decorative, `aria-hidden` rotating 3D
  cube (CSS only) whose six faces hold falling particles. The page owns the
  cube, its styles and the SVG particle symbols, and configures the shared
  `public/particle-field.js` engine with a dated theme list in US Central time:
  snow December 1–31, New Year confetti January 1–2, hearts February 7–14,
  shamrocks March 10–17, red, white and blue stars June 28–July 4, bats and
  pumpkins October 17–31, leaves for the 6 days up to Thanksgiving (4th
  Thursday of November), brand sparks otherwise. OS reduced motion (unless the
  saved motion value is `on`) and a saved `off` stop the cube at an angle and
  rest each particle at its own spot, still visible.
- src/styles/site-canvas.css owns the opaque root canvas on every page; global.css
  supplies the theme palette. Branded error pages keep their terminal treatment.
  src/styles/page-themes.css
  owns shared route theme overrides. Explicit saved themes override OS preference;
  system mode still works.
- Scripts own audits, candidate/live verification, bounded Lighthouse and the
  Git-ref deployment gate. Tests follow .test.cjs / .spec.cjs concern-based naming.

## Inquiry security contract

`/privacy/` and `/terms/` own the public website policies, presented by
`src/layouts/PolicyLayout.astro`. The contact form links both below its submit
controls, and the footer links them site-wide. Policy copy reflects personal
operation in Wisconsin and no marketing use of inquiry information. Sending an
inquiry permits a response about that inquiry; there is no separate permission
checkbox or marketing opt-in. Project terms require a separate agreement. Both routes
are configured for the existing shared browser, accessibility and integrity gates.

`/status/report/` is the problem report form, for anything broken rather than a new
project. It posts to the same protected endpoint with `kind: "report"`, so Turnstile,
the honeypot, both limiters, retry keys and the fixed recipient all apply. The handler
validates name, email, optional page and device, and the message, then sends its own
"AlienX problem report" email; any other `kind` is rejected. Acceptance leads to the
noindex `/status/report/sent/`. The Status page, footer, error pages and command palette
link to it; `/contact/` stays the project form. `public/.well-known/security.txt` and
SECURITY.md carry the private route for security problems.

`/account/` (and `/login`, which redirects there) is the sign-in page. AlienX Orders is the
only account system: `public/account.js` asks `https://orders.alienxsmarthome.com/account/session`
who is signed in, gets a name, and can ask it to sign out. This site stores no session,
password or customer data and never reads the ordering database. `csp.connectSources` in
`engineering.config.json` lists the outside addresses pages may contact; the integrity check
rejects any other. The page is noindex and is linked from the header and command palette.

Site alerts: for an Orders admin, `/account/` also asks `/account/alerts` there and shows a
section that turns push notifications on for this device (`public/push-engine.js`,
`public/push-worker.js`). Orders keeps the devices and keys. After `/api/inquiry` has an
accepted email it calls `SITE_ALERTS.announce('inquiry' | 'report')`, a private service
binding to Orders set by `worker.alerts` in `engineering.config.json`, without waiting and
with every fault caught. The call and the alert never carry who wrote or what they wrote.

`POST /api/inquiry` and `/api/inquiry/` share the same middleware boundary.
Origin (when supplied) must match; Origin is not authentication. JSON only,
16,384 streamed bytes maximum regardless of Content-Length, object payloads,
and valid bounded retry-key format are enforced before provider verification.

The bounded isolate limiter supplements the mandatory Cloudflare edge-location
binding. Missing/failing edge protection rejects requests; neither counter
claims a strict worldwide quota. Exhaustion returns 429 with Retry-After.
The status API reports missing required edge configuration as degraded.

The honeypot must be absent or exactly an empty string. Turnstile requires
configured secrets/hostnames, a bounded token, boolean success, an allowed
hostname and action `contact`. A ten-second verification timeout fails closed.
Only server-owned locals pass verified data to the handler; client headers
cannot substitute for verification. The handler independently validates fields
and allowlists and escapes submitted HTML content.

Mail goes from the fixed configured sender to the fixed business recipient;
the submitted email is a reply-to, not a caller-selected business destination.
The request identity and canonical submitted content determine a stable
idempotency key, independent of refreshed Turnstile tokens. Provider HTTP
success and a nonempty email ID are required before application success. The shared
transport performs one direct POST to https://api.resend.com/emails using the
platform's normal fetch redirect behavior and a 15-second timeout; do not add custom
redirect policy without concrete provider evidence. Logs must not contain arbitrary
transport exceptions, verification payloads, credentials or inquiry contents.

Acceptance is not delivery; neither a success-page visit nor public status proves
mail reached the receiving server or inbox. Unit/browser tests mock providers
and send no email. A real inquiry, scheduled production email, delivery event,
notification receipt and rollback drill require their own evidence. See
[project state](project-state.md) and [directory comparison](project-state.md#historical-evidence-and-consolidation-map).

## CSP and source conventions

Validate CSP against built/deployed output, not astro dev. Astro generates script
hashes; manual allowances require exact emitted-byte mapping. AX-004 removed
obsolete hashes; do not restore them speculatively. Preserve separate frame/resource
policies and Turnstile allowances. Cloudflare Web Analytics is owner-approved on both sites: `script-src` allows `https://static.cloudflareinsights.com` for the beacon Cloudflare's edge injects (it carries Subresource Integrity), and the beacon reports to the same origin's `/cdn-cgi/rum`, already allowed by `connect-src 'self'`. Integrity requires exactly that host and rejects any other script host. Static assets may bypass middleware: _headers
and dynamic responses both need validation. No blanket COEP/unsafe-inline or blind
replacement by Cleaning's host-only policy.

Page styles are external files (`csp.externalStyles` in `engineering.config.json`), not
inline blocks. Astro's client router keeps the first document's CSP while it swaps pages,
so a style inlined on the next page is not in that policy and is refused. Check a new page
by clicking through to it, not only by opening its URL.

The router also inserts a page's scripts together, so the order of `<script src>` tags is
not the order they run in. A script that needs another one imports it (`type="module"`),
as `contact-form.js`, `report-form.js` and `contact-security.js` import their engines.

Use explicit field allowlists, pinned Prettier/Astro formatting, exact dependencies
and synchronized lockfile, SHA-pinned Actions, minimal explicit permissions,
read-only checkouts and trusted workflow origins. No pull_request_target, write-all
or casually widened scopes. Only the audited approval publisher needs ref writes.
Keep all-severity dependency audit, sanitized repository/history scans and main's
fresh-analysis/zero-alert policy. Scans are heuristic, not proof no secret existed;
never print credential matches or rewrite history to hide them.

## Frontend and media

The contact intro sits above a full-width form within the responsive content
container. Fieldset rows own vertical spacing; grid children do not receive
sibling margins. Text/select controls share a minimum height and grid labels
reserve wrap space. Every route uses the shared opaque theme canvas to avoid
transparent root-gradient artifacts in full-page capture; real iOS capture remains
device evidence. The homepage and contact scenes paint their own dark background inside the page.

Prefer native HTML/CSS, semantic controls and progressive enhancement before JS
or dependencies. Verify current browser support and licenses before adapting ideas.
Require keyboard/touch, both themes, reduced motion and Safari behavior; device
acceptance stays separate. Native dialog/disclosure/form semantics, event delegation
where helpful, and cleanup on Astro swaps remain the default.
Derive timers from timestamps; use requestAnimationFrame for animation and pause
when hidden/disconnected. Keep navigation usable without enhancements and preserve
ordinary touch scrolling. Status has bounded requests and hidden-page pauses;
visible and physical palette Escape controls dismiss and restore focus correctly;
contact retries preserve request identity without reusing verification tokens.

Every command in the palette opens a page or does something to the page behind it.
`public/page-effects.js` lifts copies of what is on screen into a fixed layer and hides
the originals, so the page is never rearranged. `page-scenes.js` (trace, Matrix, hood) and
`page-level.js` (the game) load only when asked for. Each effect has one visible button,
ends on Escape, a page change or a width change, and restores focus. With motion off,
moving effects say so instead of running; X-ray holds still and lights switch at once.
Numbers in trace and `/hood` are measured or say there is no answer; never add samples.
Trace reads only the city code from `/cdn-cgi/trace`, never the address in it.
A sentence typed into the palette goes to Start a project through this tab's
sessionStorage, is read once and is never sent by itself. `CommandPalette.astro` owns
the words that choose a project type; values must match `src/pages/api/inquiry.ts`.
The About page's story index shows one chapter at a time along a winding trail, with
CSS-only scroll animation that is fully off under reduced motion or the site's motion
switch. Every chapter is
its own page under `/about/<slug>/` built with `src/layouts/ChapterLayout.astro`:
cover, introduction, "In this chapter" menu, sections and a link to the next one.
`src/about-chapters.ts` owns chapter order, titles and card teasers. The Home
Assistant chapter keeps the tracked Home Assistant SVG as its cover. Chapter
illustrations are decorative artwork, never presented as real photos; Cleaning By
Cassi uses its own logo. The story closes with Cleaning By Cassi, then AlienX Orders.
Chapter text states only what the owner has said; do not invent details.
`/orders/` presents AlienX Orders, the separate private ordering system in
`AlienX420710/alienx-orders`; AlienX Breakfast Burritos is the business it runs.
The homepage's ordering chapter opens it. The page is static content only: it
links out to `https://orders.alienxsmarthome.com/` for sign-in and shares no
account, data or code with it. The footer carries the same sign-in link. Its
screenshots in `src/images/` come from the real app on a throwaway local database
with invented names and orders; never replace them with production captures, and
never name the customers' workplace.
The Konami command and Up Up Down Down Left Right Left Right B A keyboard sequence
toggle a retro presentation for the current tab, with a short origin-story
dialog and internal links. The preference survives page navigation in that tab;
running the command again turns it off. Both dialogs keep keyboard focus inside
their controls and respect reduced-motion preferences.

The About page opens with the owner's personal story (first name only, the owner's
family photo with metadata removed, no health, child's name, surname, workplace or location
details), then the chapter index, then a closing contact link.

The image script decodes raster assets before build, with operation caching disabled
so generated files can be replaced on repeated Windows builds. Preserve originals and only
generate derivatives that serve real requests. Do not lazy-load LCP/hero imagery
by default. Use below-fold native lazy loading, intrinsic dimensions/aspect ratio,
responsive sources where needed and video posters. Keep CSS/SVG/canvas primitives
rather than unnecessary raster downloads. Detailed idea sources remain in history.

## Local work

Run npm ci, npm run format, npm run preflight and affected browser suites.
Preflight includes formatting, security scans, tests, build, generated deployment
target validation, types, Worker dry run and dependency audit.
Worker binding types are maintained by hand (see Shared Worker configuration). ALIENX_DISABLE_INSPECTOR=1
is the existing local restricted-interface workaround, not a production relaxation.
Unavailable browser execution is blocked, not passed. Release steps live only in
[operations](release-runbook.md).

## Shared engineering ownership

`engineering.config.json` owns explicit non-secret site inputs for migrated
release/monitoring/browser tooling. `scripts/site-config.mjs` validates repository
and release-ref identity. Release verification uses the shared Git-ref verifier
and trusted approval publisher; the production target guard also runs at deploy.
The shared browser runner selects committed site interaction suites without
changing business forms or recipients. The shared form monitor uses empty-token
rejection only. Shared framework/CSP/integrity implementation is described below; exact-revision
release acceptance stays in the existing findings register.

## Shared release and validation implementation

Smoke requests use unique query identifiers and explicit no-cache/no-store request
headers, matching the freshness intent of release and integrity verification.
The final exact-revision assertion still fails on a changed or stale response;
there is no retry that converts a mismatch into acceptance.

`engineering.config.json` supplies site identity, routes, selectors, rendering/CSP
inputs and image transformations. `astro.config.mjs`, `src/security.ts`, release
metadata generation, integrity/SEO verification and production smoke use the same
implementation in both repositories. `/api/release` exposes only the generated
40-character revision with no-store caching. Site-specific status schemas remain
explicit inputs to verification. Shared heartbeat retries cancel failed response
bodies best-effort; cancellation errors never convert permanent errors into retries.
The 05:00 Chicago schedule, fixed recipients and stable daily keys are unchanged.

Owner-approved HSTS preload: `src/security.ts`, `public/_headers` and the integrity
contract send and require `Strict-Transport-Security: max-age=31536000;
includeSubDomains; preload`, matching the zone's Cloudflare edge HSTS setting. The
apex is submitted to the browser preload list, so every current and future
subdomain must serve valid HTTPS.

`npm run typecheck` runs `astro check` with `typescript` 6.x, then the TypeScript 7
compiler through the `typescript7` alias (`tsc --noEmit`). TypeScript 7 has no
classic compiler API, so `typescript` stays on 6.x for `astro check` and the
transpiling tests until `@astrojs/check` supports 7;
`tests/typescript-toolchain.test.mjs` enforces that split. The
security audit accepts an npm alias only as an exact pin locked to that registry
package's tarball with an integrity hash.

## Shared Worker configuration

`cloudflare.config.ts` (shared, byte-identical) defines the production Worker for
`@astrojs/cloudflare` 15 and the `cf` CLI. Site identity, custom domains and the
form rate limiter (binding name, namespace, limit and period) come from the
`worker` section of `engineering.config.json`; Turnstile hostnames are the
configured domains. An optional `worker.database` (binding, name, id) binds a D1 database
that another Worker fills; AlienX uses it for uptime history and Cleaning sets none. The compatibility date and flags, the `src/worker.ts`
entrypoint, observability and the 10:00/11:00 UTC heartbeat crons are shared. The
adapter adds `IMAGES`; sessions stay disabled, so no SESSION KV namespace is
provisioned. The build writes `.cloudflare/output/v1`, and `npm run deploy`
uploads its default Worker with `cf deploy --prebuilt` only after the release gate
and `scripts/verify-deploy-target.mjs`. That guard rejects a leftover Wrangler
config, a Workers Build name override for another Worker and built output naming
another Worker. `npm run check` runs `cf deploy --prebuilt --dry-run`; local and CI
browser suites serve the build with `astro preview` on port 4321. The committed
`worker-configuration.d.ts` keeps strict binding types and is maintained by hand,
because `cf workers types` infers the rate-limit and assets bindings loosely;
`tests/worker-bindings.test.mjs` fails when it drifts from the configured bindings.

## Shared navigation behavior

`public/navigation.js` owns active-link rail visibility and optional
`data-command-trigger` activation. It moves only the rail, reveals after font,
resize and page lifecycle changes, and disconnects observers before Astro swaps.
Re-executing the script does not duplicate handlers. It also sets `data-overflow` on the rail to `start`, `end` or
`start end` while links are clipped on those edges, updating on rail scroll,
resize, font and page lifecycle changes, and removes its scroll listener before
swaps. Each site's header styles turn that into an edge fade and drop the fade
while a rail link has keyboard focus. Site markup and styles stay
separate; neither a command button nor an extra navigation item is added to a site.

## Shared viewport activation

`public/viewport-activation.js` marks configured elements active while they cross
the viewport centre on touch devices that allow motion. The including page passes
`data-activation` JSON: selector, active class, media query, inset (0 to below
0.5) and optional motion attribute/event. A saved motion value of `off` keeps
elements inactive. It re-evaluates on media, preference, resize and Astro page
loads, disconnects before swaps and binds once per selector. A site that does not
include it is unaffected.

## Shared particle field

`public/particle-field.js` fills containers with decorative particles. The
including page passes `data-particles` JSON: container selector, particle class,
particles per container (1–40), time zone, size and duration ranges, a theme list
and a fallback theme. Each theme names SVG symbol ids already in the page and hex
colors, and is either a fixed `MM-DD` range (which may wrap the new year) or the
`daysBefore` days up to the `n`th weekday of a month. The first matching theme
wins. Names, symbols and colors are validated; anything else stops the engine.
Each particle is an `aria-hidden` span with an SVG `<use>` and CSS variables
(`--particle-x`, `-y`, `-size`, `-duration`, `-delay`, `-drift`, `-spin`,
`-color`); the page's CSS animates it and handles motion preferences. Containers
are marked with `data-particle-theme`, filled once, and new ones are filled on
Astro page loads. A site that does not include it is unaffected.

## Shared point field

`public/point-field.js` draws a picture out of up to 50,000 moving points with WebGL 2
transform feedback. A site file passes named shapes to `bindPointField`; the page puts
`data-point-field` JSON on one canvas: shape names, view numbers for wide and narrow
screens, a breakpoint, the motion attribute/event, and either `track` (chapters whose
scroll position moves between shapes) or `follow` (a form field whose value picks one).
Shapes are sampled in short slices from a seed, so a still picture made from the same
shape matches. The page must supply those stills: the scene does not run when motion is
off, data saving is on, WebGL 2 is missing or drawn in software, or the context is lost.
`data-state="live"` on the canvas marks when it does. It starts after load, pauses
off-screen and in hidden tabs, draws fewer points on slow devices and ends before swaps.
Elements marked `data-point-stat` receive the device's own numbers; nothing is stored or
sent. `public/tile-shuffle.js` reorders a group of tiles with a view transition.

## Shared application primitives

`src/worker.ts`, `src/mail.ts` and `src/email-health.ts` are identical across both
repositories. Mail identity, timeout, daily message/key and permission to send a
customer confirmation are explicit non-secret configuration. Scheduled/business
mail always uses the fixed recipient; only Cleaning's existing confirmation path
can use its validated customer address. The scheduled time and retry contract are
unchanged.

`src/status.ts` and `/api/status` share configuration-only readiness evaluation,
strict nonblank credentials/hostnames, callable limiter checks, bodyless HEAD and
405 responses with Allow. All status responses are no-store with a restrictive
CSP and no-referrer policy, preserved through middleware. Cleaning retains its
generic private schema; AlienX retains its existing configured-check metadata.
No status request calls a provider or consumes a limiter counter.

`src/form-engine.ts` owns bounded stream reads with reader cleanup, the bounded
isolate limiter, Turnstile verification, HTML escaping, email syntax and content
digests. Site routes still own their field schemas, limits, response copy and
retry payloads. Mandatory edge bindings and independent handler validation remain.
The peer verifier compares these engines and their shared regression tests. UI
behavior and remaining route/schema extraction are still open parity work.

Scheduled mail uses the shared `sendHealthMail` transport with the explicit
`mail.healthRecipient`, independently of business inquiry `mail.recipient`.
AlienX retains alienx@alienxsmarthome.com for both; Cleaning's operational
recipient is separately owner-configured. Fixed health mail cannot accept a
runtime destination/CC/BCC override. Form notification behavior is unchanged.

## Shared challenge widget lifecycle

`public/turnstile-engine.js` owns single-instance rendering, reset, cleanup before
Astro swaps and rendering on page load. Duplicate initialization preserves the
current challenge; callbacks from a removed widget cannot update the next page.
Provider reset/remove exceptions do not interrupt form recovery. Failed render
attempts retain the site's error notification and can be retried on the next load.
Container resizes and root preference changes reevaluate adapter presentation;
only a changed size class/theme replaces the challenge. Adapters choose flexible
at 300px of available width and compact below it. AlienX uses its saved theme
when selected, otherwise the provider's automatic theme.
Site adapters retain their action, response-field name, size, callbacks and provider
bootstrap. The engine loads before those adapters; no challenge bypass or change
to server verification is introduced. Unit and mocked Chromium/WebKit cases cover
this lifecycle; they do not establish live challenge completion or mail delivery.

## Shared full-page canvas

Both headers run `public/canvas-ready.js` synchronously before form markup.
The body-positioned script waits behind the head's stylesheets and resolves
root/body styles before select insertion, avoiding stale ancestor styles in
WebKit 326092. Keep this script parser-blocking; the earlier head preference
script runs before Astro's generated CSS links and cannot provide this boundary.
It does not change theme selection, styles, form values or network permissions.

`src/styles/site-canvas.css` owns opaque, matching html/body backgrounds and a
viewport-height minimum on every HTML route. BaseHead imports it on normal,
policy, receipt and error pages. Site foundations supply `--site-canvas` from
their own theme palette as a fallback, plus constant --site-canvas-light/dark
values selected through the effective color-scheme. Page styles do not override
root backgrounds. Brand
surfaces, artwork and content remain local. Shared Chromium/WebKit coverage visits
all configured public routes and error pages at phone, tablet and desktop widths
in light/dark mode, plus explicit saved-theme precedence where supported. It
scrolls to load images before full-page capture and checks opacity, overflow and
image loading. Automated capture is separate from physical iOS Full Page acceptance.

## Shared application completion engines

Shared browser confirmation is display-only. After an accepted HTTP response with
`ok: true`, `public/confirmation-engine.js` keeps only the first name, fixed
success route and expiry in same-tab sessionStorage for ten minutes. A new submit
clears the previous name. Invalid, hostile, expired or unavailable storage retains
the generic heading. Rendering uses textContent, never HTML. Names do not enter
URLs or analytics; API contracts and email behavior are unchanged. A success-page
visit is not evidence of provider delivery or inbox placement.

`public/form-client-engine.js` owns asynchronous submission, cancellation,
stale-response suppression, timeout recovery, safe field errors, status/button
state and accepted confirmation hooks. Site adapters own fields, encodings,
validation rules, retry identity inputs, copy and fixed destinations. Failed
requests preserve entered values and require a fresh challenge. Page lifecycle
cleanup prevents departed forms from navigating or changing confirmation storage.

`src/form-request-engine.ts` owns shared edge/isolate protection orchestration
and configurable JSON/form request policy. `src/form-schema.ts` evaluates site rules;
`src/form-delivery.ts` requires successful provider HTTP plus a nonblank email ID.
`src/form-response.ts` owns no-store JSON, HTML-error negotiation, method headers
and accepted native redirects. Site schemas, message templates, recipients and
native response copy remain local.
Validation order and request-size, origin, honeypot, challenge, binding, abuse and
idempotency guarantees remain enforced by the preserved route regression suites.

`DocumentMetadata.astro` renders configured canonical, robots, social metadata,
fonts/icons and optional structured data. BaseHead supplies each site's inputs;
client routing and preference controls activate only where configured. Shared
`site-preferences.js`, `status-response.js`, `status-dashboard.js` and
`command-palette.js` separate behavior from site commands, labels and controls.
Status/palette requests abort on page departure; optional engines do not add UI.
`src/navigation-link.ts` supplies active-route semantics, and
`src/styles/accessibility.css` owns reset, focus, skip-link and reduced-motion
mechanics with local palette/layout tokens.

The Status page opens with a night scene: a saucer beams onto a smart home, beside
a plain-language answer. Both follow the cards the shared dashboard renders, using
CSS `:has()` only, so a background recheck never flickers the answer and the page
adds no script for them. No cards means checking, any `.check--degraded` means part of the
setup is missing, and `.check--error` means the live check did not answer. The four
checks sit along a dotted trail in the order a message travels. A timed light
runs that trail in CSS; it illustrates the path and is not a live measurement. Keep Operational
(answered now) and the API's `configured` state (shown as Ready: prerequisites
present, delivery unproven) distinct in all copy. The daily form test and morning
email described there are the scheduled Contact Form Health workflow and Worker
heartbeat; change the copy if either stops. The scene stays dark in both themes, and all motion stops under reduced motion
or the site motion switch.

Shared `public/live-signal.js` times real `/api/release` replies in the visitor's
browser every four seconds, up to 150 times. The answering Cloudflare location comes
from that reply's `cf-ray` header. It keeps nothing, makes no other request, pauses in
hidden tabs and stops on navigation. These are measurements of
that visit, not uptime history.

Uptime history is recorded elsewhere, because a site cannot record its own outage. The
AlienX Orders Worker loads the home page and `/api/release` over the public route every
five minutes, retries once after ten seconds, and adds each result to that US Central
day in the separate `alienx-uptime` D1 database, which holds no visitor or customer
data. `/api/uptime` (GET only) reads the last 90 days through shared `src/uptime.ts` and
the `UPTIME` binding; this site never writes them. One answer is cached per Cloudflare
location for five minutes whatever the query string, because the account's free D1 read
allowance is shared with ordering. A failed read is an uncached 503, never an empty
history. Shared `public/uptime-history.js` draws the days: any miss marks its day, the
percentage rounds down so a miss never shows as 100%, and days without checks stay
empty and count neither way. Recording began December 23, 2026; never backfill or edit
totals. Both Workers run on Cloudflare, so a Cloudflare-wide outage can appear as missing
checks rather than misses.

The Status page's static checks container owns descendant styles for dynamically
created cards, so Astro scoping does not leave engine-rendered labels unstyled.

`scripts/reference-history.mjs` owns read-only all-ref history comparison,
including root and first-parent digests with replacement refs and lazy fetching
disabled. The compare-reference-history and compare-cassi-history CLI adapters
preserve their site-specific output filenames.

## Validated publication

The shared preparation script runs the locked install, pinned write formatter,
and complete preflight before recording a source fingerprint in Git metadata.
Fingerprinting includes new/deleted files, content, executable modes and symlink
identities, excluding ignored generated outputs. Verification compares current
source and optionally a fetched full commit SHA to that validated snapshot.
Failed preparation clears older passing evidence; concurrent edits fail closed.
This local receipt is not an attestation or a CI/deployment approval mechanism.
Existing protected browser and exact-main release checks remain authoritative.
