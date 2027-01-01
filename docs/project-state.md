# AlienX — current state

Updated January 1, 2027. This file alone owns findings and dated release
evidence. AGENTS.md owns working rules, [architecture](ai-context.md) owns contracts,
and [operations](release-runbook.md) owns procedures. Do not duplicate status.

The current owner disposition supersedes historical prohibitions on a first GitHub
release tied to the retired beta acceptance checklist. Versioned releases remain
subject to the unchanged exact-revision CI and production gates. Unperformed
private-account, device, inbox and isolated-recovery acceptance is not certified
by issue closure or a release label.

## January 1 shared calendar reader — deployed

The shared reader and its tests support an optional amount from an event description
for Cleaning by Cassi. AlienX has no calendar consumer. The parser's default output
is unchanged. Both repos pin the transitive `ws` dependency to 8.23.4 after
the audit flagged 8.23.1.

[PR #268](https://github.com/AlienX420710/alienx-smarthome/pull/268) shipped as
`b0531eec37b69ca5059d7d59be316e6af18357dd`. All five main checks, the code
scanning gate, release approval and Workers Build passed. Both hostnames served
that revision. [Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/53151189564)
and [Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/53152508207)
passed.

## December 27 keyboard scrolling — candidate

Cleaning by Cassi's `main` Safari run for PR #212 failed one of 165 WebKit tests: Tab focused the
quote button, but the page never scrolled to it. The shared `accessibility.css` glided to each
control, and a new test shows a focused control still off screen right after Tab. The likely cause
is Safari dropping a glide when the next Tab comes quickly; that part is not proven, as it
happened once. While the keyboard is in use both sites now go straight to the control. Mouse and
touch keep the smooth scroll.

## December 27 `cf` 1.4.0 — verified

[PR #265](https://github.com/AlienX420710/alienx-smarthome/pull/265) merged as
`5694486c0a9a3ec995a027045b725523d801b118` and its Deploy Hook build released it; `/api/release`
on both hostnames passed. While its push build waited for approval it held the account's only
build slot, so an AlienX Orders deploy queued behind it for nine minutes.

`cf` 1.4.0 replaces 1.3.0 (Dependabot #259); the release notes change no deploy command used
here. Paired with Cleaning by Cassi.

## December 27 Deploy Hook builds — verified

[PR #264](https://github.com/AlienX420710/alienx-smarthome/pull/264) merged as
`baa282498d6cb8fc80b5c86516db0f52957374c2`. The push build timed out at the 12-minute wait, and
the Deploy Hook build then released it with no one stepping in, live on both hostnames within a
minute of approval. Main workflows, Smoke and Integrity passed.

AlienX's first late approval started a build through its Deploy Hook, which then stopped before
building: Cloudflare names a branch but no commit for a hook build, and `write-release.mjs`
required one. `buildRevision` in `scripts/verify-ci.mjs` now uses the checked-out commit in that
one case. The gate still requires it to be the newest approved `main`; the offline deploy
rehearsal covers approved, missing, stale and wrong-branch hook builds.

The first PR run failed one WebKit menu test on `/contact/`. Its trace shows the live Turnstile
challenge holding the browser until one position read took 2.6 seconds; the menu itself was
right. The menu, theme and keyboard tests now use the same Turnstile stand-in as the form tests.

## December 27 Safari on Intel Macs — verified

[PR #261](https://github.com/AlienX420710/alienx-smarthome/pull/261) merged as
`a32e224753ac050f66c7f0ad7e2fc5df56e11789`; Safari got a Mac at once and passed. The first
Deploy Hook build then failed, see above, so production kept `e97a3d7` for two hours until one
retry of the push build. `/api/release` on both hostnames then passed.

Half of the Safari attempts from December 23 to 27 on both sites never got a machine. GitHub
reported capacity limits for Apple silicon Macs only, so Safari and Browser Diagnostics now use
`macos-15-intel`. `macos-26-intel` was tried first and could not open Safari. The required check
is unchanged; one long keyboard test has more time on these slower machines. 42 of the last 50 failed
Workers Builds on both sites were the 12-minute approval wait, not a build error. The owner
saved both deploy hooks on December 27.

## December 27 automatic release after approval — verified

[PR #260](https://github.com/AlienX420710/alienx-smarthome/pull/260) merged as
`e97a3d70380401bc85c9e8b49fb44b265ff96652`. Main workflows, Smoke, Integrity and `/api/release`
on both hostnames passed.

A release whose approval outlasts Cloudflare's 12-minute wait now starts its own build
through a Deploy Hook (`scripts/release-build.mjs`); the gate is unchanged. It stays off until
the owner saves the GitHub Actions secret `CLOUDFLARE_DEPLOY_HOOK`, so it is untested against
Cloudflare. A push Smoke run waits up to 45 minutes instead of 15, which ends the false alerts
from slow Safari queues. The shared `src/gas-price-engine.ts` reads the
free weekly Midwest average from the U.S. Energy Information Administration; no page uses it
yet. The daily schedule also runs `src/daily-upkeep.ts`; this site has nothing to clear.

## December 27 dependency updates — verified

[PR #258](https://github.com/AlienX420710/alienx-smarthome/pull/258) merged as
`43bd47e01a05c937a8603e3178952d927d41c151`. `main` checks, approval and `/api/release` on both
hostnames passed. Safari passed on Playwright 1.66.1 after two waits for a Mac runner.

Astro 7.5.3 and `@simplewebauthn/server` 14.2.1 (runtime); Playwright 1.66.1, `cf` 1.3.0 and
Lighthouse 13.9.1 (tools). The passkey engine names its own key types, so 14.2.0's new default
does not apply. Dependabot #252 passed all five checks, Safari included, on Playwright 1.66.1.
The one earlier 1.66.1 Safari failure recorded below is still unexplained; no test changed.
Combines Dependabot #251 and #252, and pairs with the same update in Cleaning by Cassi.

## December 27 shared drag engine — verified

[PR #256](https://github.com/AlienX420710/alienx-smarthome/pull/256) merged as
`2b15cd40886a9c006e89d209a43d5889d1b2fb6e`. The first Workers Build reached the 12-minute CI
wait and was retried once after approval. The first Smoke run failed while the earlier release
was still served; its re-run, Integrity and `/api/release` on both hostnames passed.

`public/drag-engine.js` lets a marked item be dropped on a marked place, which only opens a
review page; it never saves. Only Cleaning by Cassi's private calendar uses it, and its browser
tests cover it. No AlienX page loads it, so nothing visible changes here.

## December 27 shared photo engine — verified

[PR #254](https://github.com/AlienX420710/alienx-smarthome/pull/254) merged as
`51cf84554acfc6357a2e1ccf5fff5ccac578b33d`. Every `main` check, Smoke, Integrity and
`/api/release` on both hostnames passed.

`public/photo-engine.js` shrinks a chosen photo to 500 KB or less on the device, which also
drops its location. Only Cleaning by Cassi uses it today (its PR #196). No AlienX page loads
it, so nothing visible changes here. Browser coverage lives with the page that uses it.

## December 24 optional planner binding engine — verified

[PR #250](https://github.com/AlienX420710/alienx-smarthome/pull/250) merged as `9243b0f` and is
live as part of `51cf845`. The paragraphs below were written before that release.

Cleaning's expanded preflight failed the existing busy-year feed-reader test at
1.23 seconds against its unchanged 1-second limit. The failed attempt is preserved
there. This candidate also adopts bounded reuse of matching recurrence expansions
within one read, with independent extra/excluded dates. Isolated reader tests pass;
these new bytes still need fresh full preparation and exact-head CI. The earlier
binding-only revision `947a89e982079d83e97d289fa2903b3eaa8057c2` remains historical
evidence, not validation of the parser change. No speed budget or release gate changed.

Coordination: [#249](https://github.com/AlienX420710/alienx-smarthome/issues/249),
paired with Cleaning [#188](https://github.com/Cassileigh/cleaning-by-cassi/issues/188).
Current baseline `f809d367ea5c2a93a3210ad2fa2f3b633ef80394` includes concurrent
push changes. Existing alert declarations and historical release findings are preserved.

The paired Cleaning private-dashboard work needs an optional Worker binding
declaration. The shared configuration now accepts `worker.plannerAi` only with a
boolean `enabled` field, declaring `PLANNER_AI` and explicit text `AI_ENABLED`
when present. AlienX has no such site flag, so its generated bindings remain
unchanged. Cleaning's site flag is false while free-plan eligibility and model
license requirements remain unverified. No model was called, agreement accepted,
account changed or real client information transmitted for this candidate.
Dependency pins and normalized locks matched Cleaning at the fresh baseline.
Local preparation and independent exact-revision CI/deployment are still required;
this paragraph does not claim a deployed change or counterpart acceptance.

## December 24 site alerts — verified

[PR #247](https://github.com/AlienX420710/alienx-smarthome/pull/247) went live as
`f809d367`. The first Workers Build timed out waiting for checks; after approval it was
retried once and passed. Smoke passed on its second attempt, and Integrity passed.

The owner can get a push notification when a project request or problem report arrives,
turned on per device on `/account/`. It says only that something arrived; the email stays
the record. This site still has no sign-in, database or key for it: AlienX Orders
(its PR #97, `b21020d4418cfe3b5ca3a0f33d7fff898d3ad041`) keeps the devices and sends, and
this Worker can only tell it "inquiry" or "report" over a private binding. Not yet tried
on a real phone. Adoption: the push engine, browser script, worker, their tests, and the
optional `worker.alerts` setting are shared; the binding and wording are site-only.
Palette searches for a site that is down now find Status. The shared push engine sends no
`Topic` header, which Apple can refuse, and logs Apple's one-word reason for a refusal.

## December 24 palette search understands questions — verified

[PR #245](https://github.com/AlienX420710/alienx-smarthome/pull/245) merged as
`3d8c2f662b6e2e4fed60fc72f89fe537e4af4e0f`. The first Workers Build stopped waiting for
Safari, so its log was read and it was retried once after approval. Both hosts then served
the revision, and Smoke and Integrity passed.

The shared search needed every typed word to match, so "how much does it cost" found
nothing. Words that only shape a question are now skipped and a plural finds its singular.
Every word that matters still has to match. Adoption: the engine and its test are shared.

## December 24 command palette that acts on the page — verified

[PR #243](https://github.com/AlienX420710/alienx-smarthome/pull/243) merged as
`d1bf9b640749457db10faf4f850afc7940e3b87e`. Safari approval outlasted the first Workers
Build's 12-minute wait; after approval its log was read and that build retried once. Both
hosts then served the revision, and Smoke and Integrity passed. Every command was run on
the live site at desktop and phone sizes, and the game was played to the end there.

Owner request: the old commands were underwhelming, mostly text in a box. The owner approved
the new set, then a working preview, on December 24. Beam, gravity, X-ray, lights, trace,
Matrix, a playable level and one live `/hood` panel replace `/help`, `/clear`, `/refresh`,
`/build`, `/version`, `/diagnostics`, `/security`, `/ping`, `/inspect`, `/network`,
`/health` and `/stack`. Search now finds pages by meaning ("burrito" finds AlienX Orders),
and a sentence such as "I need a website for my bakery" opens Start a project filled in.
Nothing is sent until the visitor sends it. The palette follows light mode and phones.
The game was first impossible to finish on a phone; platforms now let go, and a test plays it
to the end.
Also fixed: Chrome painted a white box over the Home scene when a computer without a
graphics chip repainted it. The effects were tested in desktop Chromium at phone and
desktop sizes; a physical iPhone has not been tried by the assistant.
Adoption: engines and their tests are shared; commands, words and styles are site-only.

## December 24 Home and Start a project redesign — verified

[PR #241](https://github.com/AlienX420710/alienx-smarthome/pull/241) merged as
`54f5616633c59e0f902dcdad4bc07867f5b0e2b2`; one build retry after approval, then Smoke and
Integrity passed and both hosts served it.

Owner request: give both pages the About and Status treatment and make Home an engineering
showcase that pushes the browser. The old Home described browser engineering in about
twenty text cards and showed it only in the cube. The owner approved a working preview,
its wording and layout on December 24. Home now tells its story through one live point
scene with still pictures behind it, followed by things to operate. Start a project keeps
every field, accepted value, security check and API rule; most dropdowns became buttons, and a failed
submission now focuses the first problem on the page. `ProjectCard.astro` is retired.
Local Lighthouse samples: Home 0.97 and Start a project 0.98 for performance, 1.0 for the
other categories. The scene was tested with software graphics made to pass as a real chip;
a physical iPhone has not been tried. Adoption: the engines `public/point-field.js` and
`public/tile-shuffle.js` with their test are shared; shapes, pictures and pages are site-only.

## December 24 shared passkey engine — verified

Cleaning by Cassi adds Face ID and fingerprint sign-in. `src/passkey-engine.ts`,
`public/passkey-engine.js`, their test and test helper are shared, as is the
`@simplewebauthn/server` version, so this site carries the same bytes. No page here uses
them: this site's sign-in belongs to AlienX Orders, which already has passkeys.
Adoption: adapted.

The Lighthouse workflow now reads system fonts before measuring. On Cleaning by Cassi
[PR #178](https://github.com/Cassileigh/cleaning-by-cassi/pull/178) the first homepage
sample scored 0.84 (minimum 0.85): its trace shows one 509 ms layout with 17 ms of CPU,
so 490 ms was waiting. Locally, unread fonts slowed that layout from about 58 to 74 ms and
reading them first removed the difference. The disk wait on the runner is therefore the
likely cause, not a proven one. Budgets, sample count and retry rules are unchanged.
[PR #239](https://github.com/AlienX420710/alienx-smarthome/pull/239) merged as
`87c24b0ced46621de7a3982dbf7f81fda23b8a64`; Smoke passed and both hosts served it.

## December 24 shared calendar reader — verified

Cleaning by Cassi now reads its owners' published Apple calendar. The reader,
`src/calendar-feed.ts`, and its test are shared, so this site carries the same bytes. No
page imports it and nothing here requests a calendar. The comment on `worker.database` in
`cloudflare.config.ts` is corrected in both sites. Adoption: adapted.
PR #237 merged as `45a2759`; its build timed out, so #239 delivered it.

[PR #233](https://github.com/AlienX420710/alienx-smarthome/pull/233), documentation only,
merged as `0c0273253b56a6c1045396dad0a0369e7913f345`. Its first build timed out while Safari
waited for a Mac; after approval one retry deployed it, and Smoke and Integrity passed.

## December 23 shared sign-in — verified signed out

Owner request: one login for this site and the burrito ordering site. AlienX Orders keeps
the only account and session
([orders #95](https://github.com/AlienX420710/alienx-orders/pull/95)); `/account/` shows a
name and can sign out. Contracts are in [architecture](ai-context.md).
[PR #231](https://github.com/AlienX420710/alienx-smarthome/pull/231) head
`51a04e39d8b0ee2dd54ec944e5e99b0869f192eb` passed all five checks and 612 local Chromium
tests, and merged as `1458539f5e5515bbf8a3b06fa4de76cb5717dea3`.

On main, Safari finished at 21:30 UTC, six minutes after the Workers Build stopped waiting
("Timed out waiting for required CI; deployment blocked"). Once `alienx-ci-approved-main`
named that SHA, one retry of that build deployed it. The
[Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/51439133617) re-run and
post-Smoke Integrity passed, and both hostnames returned that revision. Live Chromium at
phone size, on both hostnames, showed the signed-out page by address and by a tap from the
homepage, and Sign in opened the ordering site's AlienX sign-in. No live account was used, so
the signed-in state is covered by tests only until the owner confirms it.

A browser console may show a 503 for a page about to be opened. It is Cloudflare refusing its
own early prefetch (`cf-speculation-refused`); the real request succeeds.

Paired [Cleaning #169](https://github.com/Cassileigh/cleaning-by-cassi/pull/169) carries the
shared files without using them. Adoption: adapted.

## December 23 uptime history and problem reports — released, two form defects corrected

[PR #227](https://github.com/AlienX420710/alienx-smarthome/pull/227) added the 90-day
history, `/status/report/`, reporting routes and assistant-file pointers. Head
`10bbd71a72b05658ce78b66d7f4a821da7cc7628` passed all five checks and merged as
`1c9ffa4fdad58c14aeb4a4ebe2f053d4cd4d0952`. GitHub had no macOS runner for the main Safari
run until its sixth attempt, so the first Workers Build timed out ("deployment blocked").
After `alienx-ci-approved-main` named that SHA, one retry of that build deployed it; the
[Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/51358449093) re-run
and [post-Smoke Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/51424649585)
passed. Both hostnames returned that revision, and live Chromium showed the history (71 of
71 checks answered on its first day). No report was submitted.

The live check also found that the report form lost its styling when opened by a click from
another page. The client router keeps the first document's CSP, which did not list the
form's inlined style. Opening the URL directly worked, so the page tests missed it. Page
styles are now external files, as Cleaning already does (adoption there: already present),
and `tests/error-pages.spec.cjs` opens the form by clicking. That test failed without the
change and passes with it. The release is below.

Its CI run then failed a report-form test, which exposed an older defect on both forms. The
router inserts a page's scripts together, so a form script could run before the engine it
needs and never start. On the live site, fresh Chromium visits that clicked through from
another page never started the security check on 8 of 25 contact visits and 11 of 25 report
visits, so those visitors could not send. Opening the URL directly was unaffected. The form
scripts now import their engines; the same local measurement gave 0 of 25 on each form.
Cleaning has no client router (adoption there: not applicable).

[PR #230](https://github.com/AlienX420710/alienx-smarthome/pull/230) head
`4f64f88ce54965d09494a3dfda6d9512a37b6299` passed all five checks and merged as
`b5d177409217ce0b31a353ceae23d7e6745f31bb`. Every push workflow, the approval tag, the
Workers Build, Smoke and
[post-Smoke Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/51437868774)
passed, and both hostnames returned that revision. The live measurement was then repeated:
0 of 25 on each form for both the form and its security check, with styling intact on every
click-through path. Nothing was submitted.

## December 23 live status page — verified

Owner request: replace the "Configured" labels on `/status/` with evidence a visitor
can watch. The page now times real replies in the visitor's browser, shows an
animated night scene, and lights the path a message takes. No status request calls a
provider or consumes a limiter counter. The shared `public/live-signal.js` engine is
byte-identical in the paired
[Cleaning by Cassi #162](https://github.com/Cassileigh/cleaning-by-cassi/pull/162),
which has its own quiet page. Adoption there: adapted.

[PR #222](https://github.com/AlienX420710/alienx-smarthome/pull/222) first head
`41d7482` failed the accessibility check: the refresh button kept its busy colour for
a frame after it was re-enabled. It now dims instead. Final head
`4e41af58519bd9fbfb385b759f247a31edf09d0b` passed all five exact-head checks (Safari
on its fourth attempt; the earlier ones got no macOS runner) and merged as
`094dba54569061fa5a2c1b1c3f47ea57cb2bcec4`. On main, Safari passed on its third
attempt after two with no runner. Meanwhile the first Workers Build had timed out
waiting for approval ("deployment blocked") and Smoke had timed out waiting for the
revision. Once `alienx-ci-approved-main` named that SHA, one retry of that exact build
deployed it, and the
[Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/51272150004) re-run
and [post-Smoke Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/51290710010)
passed. Both hostnames returned that revision. Live Chromium at 1280px dark and 390px
light showed the page answering, all four checks ready, no console errors and no
sideways overflow. This is not physical-device acceptance.

The evidence-only [PR #224](https://github.com/AlienX420710/alienx-smarthome/pull/224)
merged as `5e6254222cd8692c57fd786fad3e87e1453dc99d` but was not approved or deployed:
its main Safari run got no runner once, then failed one of 209 WebKit tests. That test
counted every running animation once under reduced motion. The shared rule shortens
transitions to 0.01ms rather than removing them, and the snapshot held four entries. A
Chromium run of the live page recorded four such 0.01ms transitions and no longer motion,
so the page was unchanged. The test now fails on anything longer than 1ms, looping or
scroll-driven, and still failed when motion was deliberately allowed.

## December 22 illustrated About chapters — verified

The About chapters became scrolling stories with illustrations and their own pages.
[PR #217](https://github.com/AlienX420710/alienx-smarthome/pull/217) merged as
`5147c1f913c681fa393e354f1066c6b2ca9a3392` but its main Safari run never passed in
three attempts, so it was not approved. It was superseded by
[PR #220](https://github.com/AlienX420710/alienx-smarthome/pull/220), whose head
`656a801806ac096030f9d6567f04a7da9dd14d9e` passed all five exact-head checks and merged
as `0b54bc0952d163f1fd3e7f90e3c5ffebf3d14841`. Its five main push workflows,
[Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/51244919343) and
[post-Smoke Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/51246461806)
passed on their first attempts.

## December 22 AlienX Orders showcase and personal About page — verified

Owner decision (December 22): the ordering system is named AlienX Orders, and
AlienX Breakfast Burritos is the business it runs. The homepage gains an AlienX
Orders project card, `/orders/` shows how the system works, and the page and the
footer link to its separate sign-in. The About story gains two closing chapters,
Cleaning By Cassi and then AlienX Orders. The screenshots were taken from the real app
on a throwaway local database with invented names and orders. This is site content,
so Cleaning by Cassi needs no matching change.

Owner decision (December 22): the About page opens with the owner's personal story
and family photo before the technical chapters. The owner approved the photo and
the wording. During drafting the accessibility suite caught card text at 4.18:1 in
the light theme; it was darkened before publication.

[PR #210](https://github.com/AlienX420710/alienx-smarthome/pull/210) head
`5c33291fcd79f1d6b002d7776ee6bf83bac24e06` passed all five exact-head checks and
merged as `f8520454b6e8def8691af6c74c9cf8f048d3bf2f`. That revision was never
approved or deployed: its main Safari run got no macOS runner twice, and it was
superseded by [PR #212](https://github.com/AlienX420710/alienx-smarthome/pull/212), whose
head `a770cf42b9731c97b6340a22a0f18219a28d2166` passed all five exact-head checks
(Safari on its third attempt; the first two got no runner) and merged as
`49f3bfd7d8abfbcc0888b5d61570265c3e5acac0`. All five resulting-main push workflows
passed (Safari on its second attempt, same cause) and `alienx-ci-approved-main`
named that SHA. The first Workers Build had failed closed waiting for that approval;
its one retry succeeded. The first Smoke run failed because nothing had deployed;
its [re-run](https://github.com/AlienX420710/alienx-smarthome/actions/runs/51142260710) and
[post-Smoke Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/51160162006)
passed. Both production hostnames returned that exact revision, and live Chromium
loaded `/`, `/about/` and `/orders/` with no console errors or sideways overflow.
This verifies deployment, not physical-device acceptance.

## December 22 Cloudflare Web Analytics CSP allowance — verified

Owner decision (December 22): allow Cloudflare Web Analytics on both sites rather
than disable it. Cloudflare's edge injects its beacon from
`static.cloudflareinsights.com` for browser requests, and `script-src` had blocked
it. The shared `src/security.ts` header policy, `astro.config.mjs` generated policy
and `scripts/integrity-contract.mjs` now allow and require exactly that host; the
beacon reports to the same origin's `/cdn-cgi/rum` under the existing
`connect-src 'self'`, so no other directive changed. A local Chromium run with the
injected tag added loaded the beacon with its integrity hash and no CSP violation.

[PR #206](https://github.com/AlienX420710/alienx-smarthome/pull/206) head
`eb67fcd78bb9866262ac781e5704e543f952a673` passed all five exact-head checks
(Safari after one re-run: the first attempt got no macOS runner and ran no steps)
and merged as `b835eab2545f67e4027eeebe79e475a534b7703b`, linked with
[Cleaning by Cassi #159](https://github.com/Cassileigh/cleaning-by-cassi/pull/159).
All five resulting-main push workflows passed, `alienx-ci-approved-main` named that
SHA, Workers Build succeeded, and [Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/51060802434)
and [post-Smoke Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/51062179317)
passed. Both production hostnames returned that exact revision. Live Chromium on
both hostnames loaded the edge-injected beacon (200) and its report to
`/cdn-cgi/rum` was accepted (204), with no CSP violation logged. This resolves the
beacon block recorded in the holiday hero cube entry below.

## December 22 holiday hero cube — verified

Owner request: bring the [3D cube with snowflakes](https://hcodes.github.io/snowflakes/examples/3d_cube.html)
concept to the homepage as a showcase, with holiday themes. The hero panel centre
(formerly two spinning rings and an X) is now a CSS 3D cube whose faces hold
falling particles chosen by date in US Central time (snow, New Year confetti,
hearts, shamrocks, Fourth of July stars, Halloween, Thanksgiving leaves; brand
sparks otherwise). The demo's library injects styles, which the site's
`style-src 'self'` would block, so the behavior is a new shared
`public/particle-field.js` engine with `tests/particle-field.test.mjs`, added
byte-identical to Cleaning by Cassi without loading it there. Reduced motion and
a saved motion-off keep the cube and particles still and visible. Locally: unit
tests, 249 responsive and 58 accessibility Chromium tests passed, with a new
interaction test that failed when the motion-off rule was removed. WebKit was not
run locally. The first exact-head Safari run failed that test: right after a live
motion-off change, WebKit still reported a particle's pre-change `top`, though its
animation had already stopped. The test now waits for the settled state, keeping
the same assertions.

[PR #204](https://github.com/AlienX420710/alienx-smarthome/pull/204) head
`d9bb65a55f68e3a4bd8b6a028afd07e0b97ea561` passed all five exact-head checks
and merged as `663d9870b0d07faae9301c14c5aea586dba771b3`, linked with
[Cleaning by Cassi #156](https://github.com/Cassileigh/cleaning-by-cassi/pull/156).
All five resulting-main push workflows passed, `alienx-ci-approved-main` named that
SHA, Workers Build succeeded, and [Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/50969155697)
and [post-Smoke Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/50970048774)
passed. Both production hostnames returned that exact revision. Live Chromium
showed all six faces with the `snow` theme and 48 particles. It also logged one
pre-existing CSP block: Cloudflare injects its Web Analytics beacon
(`static.cloudflareinsights.com`) at the edge for browser requests on both sites,
and `script-src` blocks it, so that beacon likely records nothing. It is not in
either repository; whether to disable the injection or allow it is an owner
decision. This verifies deployment, not physical-device acceptance.

## December 18 HSTS preload and TypeScript 7 type check — verified

Both owner-approved. Both zones already sent `max-age=31536000; includeSubDomains;
preload` from Cloudflare's edge HSTS setting, with Always Use HTTPS on and a 301
from HTTP to HTTPS on the apex and www; hstspreload.org's eligibility check
returned no errors or warnings. All web hostnames in both zones are Cloudflare-proxied HTTPS, including three
Home Assistant tunnel hostnames on this zone (one tunnel was offline with a 530
response but valid TLS). alienxsmarthome.com and cleaningbycassi.com
were submitted on December 18 and both report `pending`; browser-list inclusion is
not yet evidence. The Worker header, `public/_headers` and the integrity contract
now include `preload`, so the directive no longer depends only on the dashboard
setting.

TypeScript 7.1.2 has no classic compiler API (its `typescript` entry exports only
the version), which `@astrojs/check` 0.9.12 (peer `^5 || ^6`) and the transpiling
tests require. `typescript` stays 6.0.3, and the exactly pinned `typescript7` alias
now runs `tsc --noEmit`. Locally it checked the same 121 project files as 6.0.3
with 0 errors in both repositories and reported a deliberately planted type error.
Paired with Cleaning by Cassi #151.

[PR #202](https://github.com/AlienX420710/alienx-smarthome/pull/202) head
`cc10a2d1ff9b0f8227b8bf8a91a3360169333e5e` passed all five exact-head checks and
merged as `8559a25e411c07e7ed67c5afba0dd2b93f480ff6`. A GitHub outage around 20:07
UTC failed Accessibility and CodeQL `Analyze (actions)` at checkout, so no tests
ran. Accessibility passed on re-run; the default-setup CodeQL run cannot be retried
through the API and is not a required check. Safari got no macOS runner once, then
passed. On main, all five checks passed (Safari on the first attempt) and Workers
Build `b057596e` logged `CI approved main 8559a25…` and deployed version `45c90240`
with both crons. Production Smoke and Integrity passed; both hostnames serve
`/api/release` revision `8559a25` with `Strict-Transport-Security:
max-age=31536000; includeSubDomains; preload`.

## December 18 Cloudflare adapter 15 migration — verified

`@astrojs/cloudflare` 15.0.0 no longer reads `wrangler.json`, so Dependabot #191
failed every check. The Worker now comes from a shared `cloudflare.config.ts` that
reads this site's name, custom domains and inquiry rate limiter from the new
`worker` section of `engineering.config.json`; `wrangler.json`, the Wrangler
dependency, `cf-typegen` and `scripts/scope-worker-types.mjs` are removed, and
`cf` 1.2.0 is pinned. `npm run deploy` keeps the release gate and now runs
`cf deploy --prebuilt`; the deploy-target guard checks the built
`.cloudflare/output/v1` Worker and rejects leftover Wrangler config. CI browser
workflows use `astro preview`. Locally, the `cf deploy --prebuilt --dry-run`
bindings matched production (IMAGES, INQUIRY_RATE_LIMITER, ASSETS,
TURNSTILE_HOSTNAMES); the built config kept both domains, both crons and
`src/worker.ts` with its scheduled heartbeat; every rendered page was
byte-identical and response headers (CSP, HSTS, framing, referrer and permissions)
matched the previous build. `npm run check` passed and the responsive and
accessibility suites passed 306/306 in Chromium. `worker-configuration.d.ts` stays
hand-maintained with strict types and a new drift test, because `cf workers types`
typed the rate-limit and assets bindings loosely. Paired with the Cleaning by
Cassi migration; supersedes Dependabot #191, which closed.

[PR #198](https://github.com/AlienX420710/alienx-smarthome/pull/198) head
`b8500d0bd7f64e2ea6d8f9a47e7ce43e47e1badf` passed all five exact-head checks
and merged as `3921b54e662d2dba046b9c2b9d34a719a9c70fb5`. Its PR-branch Workers
Build first failed because the dashboard non-production command still ran
`npx wrangler versions upload`, which refuses cf Build Output; with owner approval
that command is now `npx cf workers versions create --prebuilt`, and build
`3278cbcc` then uploaded an unrouted version with the expected bindings. On main,
Quality, Responsive, Accessibility and Lighthouse passed; Safari was cancelled
twice without running because no macOS runner was acquired, then passed on the
third attempt, after which Release Approval moved `alienx-ci-approved-main` to the
merge SHA. The first production build (`43d8bc42`) failed closed before
deploying: `git ls-remote` timed out while waiting for approval. Its single retry,
build `85dd716c`, logged `CI approved main 3921b54…`, verified the deploy target
and ran `cf deploy`, keeping both custom domains, both crons and the same
bindings (version `84ed5fb1`). Production Smoke (re-run after the deploy) and
Production Integrity passed; both hostnames serve `/api/release` revision
`3921b54`.

## December 18 Playwright 1.66.0 test tooling — verified

`@playwright/test` moves from 1.65.2 to 1.66.0 (test-only; no runtime or
production dependency changes). Dependabot #192 with exactly this lock change
passed all five exact-head checks, including Safari / WebKit, on December 18.
1.66.0 predates 1.66.1, whose single Safari run failed the contact keyboard test
(`#name` focused with viewport ratio 0 after invalid submission; see the
dependency audit entry below). That job kept no trace for the test, and macOS
WebKit is not available in the assistant container, so the 1.66.1 root cause is
still unresolved: it may be a 1.66.1 WebKit regression or an intermittent
focus-scroll failure. The test was not weakened. Paired with the identical
Cleaning by Cassi change; supersedes Dependabot #192, which was closed.

[PR #196](https://github.com/AlienX420710/alienx-smarthome/pull/196) head
`9b8018863874ece8e0bf4584eda0600bc45ea73a` matched the prepared-source receipt,
passed all five exact-head checks including Safari / WebKit, and merged as
`bbdbd1baa8e6b380c287a51d00d6915373d0adfd`, linked with
[Cleaning #145](https://github.com/Cassileigh/cleaning-by-cassi/pull/145).
Resulting-main Safari Compatibility also passed, all push checks passed and
`alienx-ci-approved-main` pointed to that exact commit. Cloudflare Workers Build
`2658e91b-57ff-48fc-94f7-babe37dd3126` succeeded, followed by
[push Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/50236077311)
and [post-Smoke Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/50236981381),
both successful. Three cache-busted reads from each production hostname returned
HTTP 200 and that exact revision. The 1.66.1 WebKit failure remains unresolved.

## December 18 mobile navigation edge fade — verified

On narrow screens the header rail auto-scrolls to the current page and clipped
the first link with no cue (for example, `/contact/` at 390px showed `lome`).
The shared `public/navigation.js` now marks the rail with `data-overflow`
(`start`, `end` or `start end`) while links are hidden on those edges, and the
header styles fade only those edges. The fade is removed while a rail link has
keyboard focus, so focus outlines are never dimmed. Local Chromium checks at 320
and 390px showed the expected tokens on home, contact and status, and focus
removed the mask. The counterpart is Cleaning by Cassi's paired header change.

[PR #195](https://github.com/AlienX420710/alienx-smarthome/pull/195) head
`d6536d22538afb296cc4fd8195aaf71ef008a821` matched the prepared-source receipt,
passed all five exact-head checks and merged as
`f9c9085894aecdf77286277cb353befb2c989f40`, linked with
[Cleaning #144](https://github.com/Cassileigh/cleaning-by-cassi/pull/144). All
resulting-main push checks passed and `alienx-ci-approved-main` pointed to that
exact commit. Cloudflare Workers Build `45ab97d5-da9c-4b6a-a40a-aed6485be8a7`
succeeded, followed by
[push Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/50232228529)
and [post-Smoke Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/50233218436),
both successful. Three cache-busted reads from each production hostname returned
HTTP 200 and that exact revision. Live Chromium at 390px showed `end` on home and
`start` on contact with the matching mask. This verifies deployment, not
physical-device acceptance.

## December 18 reason-card engine extraction — verified

The open classification gap for `src/components/AnimatedReasonCard.astro` is
resolved in source. Its inline touch-motion script moved into the new shared
`public/viewport-activation.js` engine, with `tests/viewport-activation.test.mjs`.
The homepage passes the card selector, active class, media query, inset and
AlienX motion preference names as `data-activation` JSON, so the card is now a
behavior-free `site-template`. Touch, reduced-motion, saved motion-off, resize,
page-load and swap behavior is unchanged. The counterpart in Cleaning by Cassi
adds the identical engine, test and peer-list entries without loading the engine
on that site. `verify:peer` passed in both directions with complete inventories
and no pending extraction.

[PR #194](https://github.com/AlienX420710/alienx-smarthome/pull/194) head
`17966b40dbe6e543c34e8055eb4f6319aadc7759` passed all five exact-head checks
and merged as `6e43de481fd2d93e0cb74fbf07c8d07d280cdcac`, linked with
[Cleaning #143](https://github.com/Cassileigh/cleaning-by-cassi/pull/143). All
resulting-main push checks passed and `alienx-ci-approved-main` pointed to that
exact commit. Cloudflare Workers Build `eae4b955-88f2-4ad6-bfb0-390d8ef10a8e`
succeeded, followed by
[push Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/50229230178)
and [post-Smoke Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/50230358600),
both successful. Both production hostnames returned that exact revision and
served `/viewport-activation.js`. This verifies deployment, not physical-device
touch acceptance.

## December 18 dependency audit and footer repair — verified

Unchanged main `6fafd4f69566baa28b35babe789610824c36b256` failed the
mandatory all-severity audit with eleven findings: ws (GHSA-37g9-w4hg-h9qr,
high), minimatch (GHSA-3924-r96c-gp9w, low), semver (GHSA-rfgr-cjwv-66j6,
moderate) and three css-what advisories published after #186 (moderate). Every
open Dependabot PR (#182, #185, #187, #188, #189) failed Quality on this
baseline. The consolidated candidate takes the latest same-major production and
development pins, actions/setup-node v7.2.0 and a scoped `svgo` override to
css-select 7.0.0 / css-what 8.1.0, the first patched line; svgo 4.1.0 still
declares the vulnerable majors. A local svgo selector-inlining check passed on
the overridden graph. It supersedes the ws/minimatch intent of #186.
`@astrojs/cloudflare` 15 and TypeScript 7 are separate major-version reviews.
Playwright stays at 1.65.2: with 1.66.1, the first PR-head Safari run
([job 154882588124](https://github.com/AlienX420710/alienx-smarthome/actions/runs/50219272641/job/154882588124))
failed the WebKit contact keyboard test because `#name` was focused but
reported a zero viewport ratio after invalid submission. The same test passed on
main with 1.65.1 and on #189 with 1.65.2. Upgrading to 1.66 needs its own
investigation of WebKit focus scrolling; the test was not weakened.

The site-template footer rendered `© 2026AlienXSmartHome` and
`Built with Astro·Deployed on Cloudflare` in production because compressed
HTML removes newline whitespace between inline elements. Explicit spaces now
render the intended text; the decorative separator is hidden from assistive
technology. `src/components/AnimatedReasonCard.astro` remains absent from
engineering-inventory.json and contains a behavioral script body, which the
site-template kind forbids; it needs an explicit classification or shared-engine
extraction decision. The Cleaning counterpart for the shared dependency change
is [Cleaning #139](https://github.com/Cassileigh/cleaning-by-cassi/pull/139);
`verify:peer` stopped on that unclassified file in both directions, so the
shared pins, overrides, scripts, workflow pins and all 588 normalized lock
entries were compared directly and matched.

[PR #190](https://github.com/AlienX420710/alienx-smarthome/pull/190) head
`da8a608cde51a396aa0a13b6b2e417748dda589c` matched the Node 22 prepared-source
receipt and passed all five exact-head checks, then merged as
`77f3cc258833c359c7be0d18e06be57a82e3bce1`. All five resulting-main push
checks passed and `alienx-ci-approved-main` pointed to that exact commit.
Cloudflare Workers Build `ff68c448-101d-41a8-9ecf-8a078fe98554` succeeded,
followed by [push Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/50224195918)
and [post-Smoke Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/50225119321),
both successful. Three cache-busted reads from each production hostname returned
HTTP 200 and that exact revision, and the live footer rendered the corrected
text. Superseded PRs #182, #185, #186, #187, #188 and #189 were closed. This
verifies deployment, not a real inquiry, inbox receipt or physical-device
acceptance; the AnimatedReasonCard classification and Playwright 1.66 remain open.

## November 25 homepage motion and Safari release — verified

[PR #176](https://github.com/AlienX420710/alienx-smarthome/pull/176)
updated the shared production dependencies. [PR #178](https://github.com/AlienX420710/alienx-smarthome/pull/178)
shipped the homepage feature-card motion. [PR #179](https://github.com/AlienX420710/alienx-smarthome/pull/179)
made native Safari wait for DOM and stylesheet readiness directly. Its Cleaning
counterpart exposed a separate WebDriver timeout after stylesheet readiness;
[PR #180](https://github.com/AlienX420710/alienx-smarthome/pull/180)
therefore separated font readiness from animation-frame settling and added a
bounded frame fallback. The equivalent Cleaning fix is
[PR #129](https://github.com/Cassileigh/cleaning-by-cassi/pull/129).

The final #180 head matched the Node 22 prepared-source receipt, passed the
all-severity audit with zero vulnerabilities and all five exact-head checks.
Merged main `b722f8a1a4bf830021fd98d9dae2435af606e2ff` passed all five push
checks; `alienx-ci-approved-main` pointed to that exact commit. Cloudflare
Workers Build `dfd371d1-f5bf-43be-8241-069ecf15f772` succeeded, followed by
[push Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/45540203574)
and [post-Smoke Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/45540999549),
both successful. Three cache-busted reads from each production hostname returned
HTTP 200 and that exact revision. This verifies deployment, not a real inquiry,
inbox receipt or new physical-device acceptance.

## November 5 shared dependency audit repair — verified

The unchanged shared lockfile's all-severity audit reported eight existing
findings: four moderate and four high.
[PR #170](https://github.com/AlienX420710/alienx-smarthome/pull/170) merged as
`bcd5ddb8546586517e3d6cc9242a9ec90fe0ee78`. The counterpart is
[Cleaning #117](https://github.com/Cassileigh/cleaning-by-cassi/pull/117), following
the dependency investigation initially coordinated in Cleaning #115. The repair resolves
fast-uri 3.1.9, Zod 4.6.7 and Undici 7.30.1 / 8.12.2. The scoped unifont
override preserves its Undici 8 dependency rather than downgrading it to 7.
Puppeteer Core 25.13.0 is the first compatible parent beyond the advisory's
affected range through 25.12.0; its declared BiDi/Zod graph replaces the
vulnerable Zod 3 dependency. This keeps the correction smaller than the original
25.16.0 dependency proposal, while retaining the existing direct package pins,
unrelated lock resolutions and site-specific inputs.

Final Node 22 preparation passed 228 unit tests, the full reachable-history scan,
build/type checks, Worker dry run and the all-severity audit with zero
vulnerabilities. The fetched PR head
`517b08987e564297ec2cb75e661c42f3cea0f1c3` matched the prepared source.
All five exact-head PR checks and all five resulting-main push checks passed on
their first attempts. Fresh Actions and JavaScript CodeQL and the resulting-main
zero-open-alert policy passed. The actual `alienx-ci-approved-main` tag matched
the exact merged revision; publisher-job success alone was not used as approval.

Workers Build 127334714542 (build `994f5c8c-dda1-4c8e-abbd-69c20f8bd9b9`)
succeeded. The older in-progress provider check refers to that same build UUID.
[Initial push Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/42051819501)
passed for the exact revision at 15:16:24 UTC, followed by automatic
[post-Smoke Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/42053296178)
at 15:17:09 UTC on November 5. Both production hosts served the exact revision.
TLS 1.0/1.1 were rejected and TLS 1.2/1.3 accepted; CBC and static-RSA negotiation
remain observed. No release-check rerun or gate weakening was needed.

The complete source comparison passed across 177 AlienX and 183 Cleaning
implementation files after Cleaning adopted the published AlienX confirmation
test's removal of the retired contact-checkbox step. Site identity, form fields
and content remain local. This source comparison does not certify the
counterpart's independent production release. Earlier failures and private
account, device, inbox and isolated-recovery acceptance limits remain recorded
below; no real inquiry or email was sent for this repair.

## October 21 contact keyboard submission correction — verified

The owner requested removal of the required inquiry contact checkbox because it
blocked keyboard-only submission. [PR #161](https://github.com/AlienX420710/alienx-smarthome/pull/161)
merged as `af0d5f92eb25e26d5eae51a415c5a1c20c5a8b4c`. The page, client
payload and API no longer require the field. The privacy notice, required
project fields, Turnstile, honeypot, rate limits and idempotency remain. The
success destination now matches the configured trailing-slash route.

The published PR head `326b423a63534e96ea43119e2a3f334bb3d4f2e9`
matched the Node 22 prepared-source fingerprint and passed all five exact-head
checks. Local mocked API and Chromium/WebKit keyboard tests submitted without
the removed field; confirmation, policy-link and retry checks passed. Main passed
[exact-revision release approval](https://github.com/AlienX420710/alienx-smarthome/actions/runs/39707814541),
Workers Build `29d56ee5-92d0-44be-8d90-0be2f6e21b3c`,
[production Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/39707684580)
and [post-Smoke Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/39708491657).
Both production hostnames served the exact merged revision, and the live
`/contact/` page returned 200 without the checkbox and with its privacy notice.
No real inquiry or inbox receipt was tested.

## October 21 Matrix and About follow-up

[PR #157](https://github.com/AlienX420710/alienx-smarthome/pull/157) merged as
`88996978e00997676346cd59dfa756564890df98`. `/matrix` now shows ten seconds
of green code rain and closes; the linked About story index leads to chapter
summaries and a separate Home Assistant article. The previously unused tracked
SVG is cover artwork; additional personal details remain explicitly open for the
owner to fill in. The first PR-head Safari check found that WebKit skipped the new
links with Tab. The corrected head `a667508434347180b1e117e52580c5ec7da6c305`
passed all five checks, including Safari. The scan also corrected stale TypeScript
5.9/KV-session text, removed dead About CSS and aligned optional Dependabot label
settings with Cleaning. AlienX's `dependencies` label existed; this was a parity
correction. Astro sessions remain disabled.

[Exact-revision release approval](https://github.com/AlienX420710/alienx-smarthome/actions/runs/39670788931),
[push Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/39670604964)
and [post-Smoke Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/39671874334)
passed. Workers Build `05277d3c-47d8-4a68-973d-992e713d1fc0` was recorded
for that main commit; both production hosts subsequently served its exact
revision. The shared command palette
counterpart [Cleaning #96](https://github.com/Cassileigh/cleaning-by-cassi/pull/96)
also merged and passed its own production Smoke and Integrity at
`ec7f24fc07129b204d637b96a8bdd184ca5f3af4`. Neither deployment certifies
unperformed private or owner acceptance, and no v1.0 GitHub release was published.

The #155 main revision passed all five checks, CodeQL/zero-open-alert policy and
exact-revision approval, but its
[push Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/39628203601)
timed out while production still served `8557236d22de045ae1b2d039b3baf7de2255a067`.
The unchanged revision's Workers Build finished later. The justified
[Smoke rerun](https://github.com/AlienX420710/alienx-smarthome/actions/runs/39628203601/attempts/2)
and [Production Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/39636998715)
then passed on both production hosts, and [operator alert #156](https://github.com/AlienX420710/alienx-smarthome/issues/156)
was closed. That original timeout remains historical evidence, separate from the
successful #157 deployment.

## October 19 hidden-input regression release

[PR #151](https://github.com/AlienX420710/alienx-smarthome/pull/151) merged as
`028e2b85ad07bec4c1319337f0a2fcc963481b51`. The theme snapshot now excludes
nonvisual hidden inputs, including late Turnstile response inputs, while retaining
visible controls, axe checks and Services disclosure expansion. The deterministic
regression ignores hidden insertion and still detects a real visible color change.
The original #143 failure remains evidence of the test defect; this correction
does not weaken accessibility or contrast thresholds.

All five resulting-main checks, fresh CodeQL and the zero-open-alert policy passed.
The release approval tag matched the exact revision. Workers Build 118255847099
(build `a115d56e-6187-4533-adf1-64ebdd493325`) succeeded.
[Push Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/39308806479)
and [post-Smoke Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/39309773928)
passed at the exact revision on both production hosts. TLS 1.0/1.1 were rejected;
TLS 1.2/1.3 were accepted. Local focused tests, complete-source preparation and
fetched-commit verification are recorded in the PR separately from production
acceptance.

The identical counterpart, [Cleaning #85](https://github.com/Cassileigh/cleaning-by-cassi/pull/85),
merged as `39e185a8996857e37a43c9731e4b6403eec821ae` and was independently
verified. All five main checks, fresh CodeQL/zero-alert policy, the exact
`cleaning-ci-approved-main` tag and Workers Build 118266811835 passed.
[Cleaning push Smoke](https://github.com/Cassileigh/cleaning-by-cassi/actions/runs/39311739541)
and [post-Smoke Integrity](https://github.com/Cassileigh/cleaning-by-cassi/actions/runs/39312939098)
passed at that revision on both production hosts, rejecting TLS 1.0/1.1 and
accepting TLS 1.2/1.3.

Reciprocal peer verification passed across the complete 176 AlienX / 181 Cleaning
implementation-file inventories with no pending or unclassified entries. Shared
engineering and normalized dependency locks match; explicit site identity,
content, routes, fields and optional controls remain separate. The audited parity
work is complete; #122 and Cleaning #39 are closed as completed.
This does not convert the retired private-account, device, inbox or isolated-drill
acceptance into independently verified results.

## October 18 beta scope disposition and source audit

The owner requested closure of irrelevant or non-actionable beta/parity work.
Issues #59, #60, #61 and #62 are closed as **not planned**. This retires the
remaining formal acceptance checklist; it does not claim that missing checks
were performed. Compatible recovery is proven, but the isolated negative drill
was not. The October 14 device and MFA results remain owner-reported; detailed
device records and private recovery/token/WAF/alert review were not independently
verified. The About story and policies are deployed; a separate blanket editorial
sign-off is not invented. Reopen a task for a concrete defect or a newly scheduled
operator exercise, rather than treating missing assurance as an application bug.

CBC/static-RSA negotiation is a real compatibility observation, not evidence of
successful exploitation. No private account certification or comprehensive
accessibility certification follows from closing these issues. Existing security,
release, monitoring and accessibility checks remain enforced.

Fresh source audit compared AlienX `1f99c079427e6da6ae58f1b723fa755fac872a21`
with Cleaning `ebe2f6f93f581585bca6ca7b5a5cfebf542fa075`. The shared application
engines and confirmations are implemented in #148 / Cleaning #84. Complete
inventories classify 176 / 181 implementation files with no pending or unclassified
entries. Package scripts/pins and normalized locks match; remaining application
adapters preserve declared site inputs, routes, messages and optional controls.
The shared drift found was Cleaning's two heading-contrast test files. A review
of the earlier PR #143 failure also found an unpublished correction: late hidden
Turnstile inputs could enter the visual theme snapshot and falsely change its
element list. The paired test correction excludes only nonvisual hidden inputs
and retains a regression that still rejects a real visible theme change. The
heading correction keeps fractional screenshot crops inside the viewport and
below sticky banners without changing contrast thresholds. Final test release
verification is the remaining #122 / Cleaning #39 work; the old application
extraction/confirmation/canvas checklist is superseded.

The first parity correction, [PR #150](https://github.com/AlienX420710/alienx-smarthome/pull/150),
merged as `74eb418c787cf30ebd5c954b2704a6c5577e61cd`. It aligns the
heading-contrast helper and regressions with Cleaning. All five resulting-main
checks, CodeQL and zero-open-alert policy, and Workers Build 117841328952
passed. [Push Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/39183004274)
and [post-Smoke Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/39183618999)
passed on both production hosts at the exact revision with live TLS protocol
checks. The hidden-input test correction remained unpublished at this revision.

At the initial audit, main `1f99c079427e6da6ae58f1b723fa755fac872a21` passed
all five required checks, fresh CodeQL, zero-open-alert policy, approved release
evidence and Workers Build 117438320286.
[Push Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/39046695695)
and [post-Smoke Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/39047262086)
passed at that exact revision on both hosts. TLS 1.0/1.1 were rejected and TLS
1.2/1.3 accepted. Older dated sections below retain the evidence available at
their date; their pending/open wording does not reinstate retired scope.

## October 17 shared application release

[PR #148](https://github.com/AlienX420710/alienx-smarthome/pull/148) completed the
remaining shared application engines and the full engineering inventory, preserving
site fields, templates, identity and optional controls as explicit adapters. The
paired Cleaning #84 candidate has not yet been released, so parent #122 / Cleaning
#39 remains open pending independent acceptance of both sites.

Final Node 22 preparation passed 227 unit tests, source/history scans, formatting,
build/type checks, Worker dry run and zero-vulnerability dependency audit. The
fetched head `b5395387a6b976ee7f4f1b7507702c09e1a3d6f1` and merged main
`5b799129795d4faab02d04eac1fa8c4fcc8c5257` both matched the prepared source.
All five checks passed on the up-to-date PR head and resulting main; fresh Actions
and JavaScript CodeQL analyses and the zero-open-alert policy passed. The exact
`alienx-ci-approved-main` tag was verified. Workers Build
`81bd06b5-3228-4f47-b88f-8974d65fb000` succeeded (check 117434261606).
[Push Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/39045328734)
and [post-Smoke Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/39045854941)
passed at that exact revision on both production hosts. TLS checks rejected
TLS 1.0/1.1 and accepted TLS 1.2/1.3; CBC and static-RSA negotiation remains
observed under #61. No real inquiry or replacement email was sent.

Initial PR security scanning found that the inventory's HTML-script regular
expressions missed noncanonical closing tags. The validator now uses the existing
pinned HTML parser; whitespace, malformed endings, quoted attributes and nested
templates have regressions. The original CodeQL failures are retained in PR #148
and paired Cleaning #84; the corrected AlienX head passed fresh preparation and
CodeQL without dismissing alerts.

Visual validation also found that dynamic Status cards did not receive Astro's
scoped styles. Descendant selectors now apply beneath the static checks container;
a browser geometry regression protects separate card labels, states and details.
Initial PR accessibility then found insufficient light-theme contrast on those
labels. The muted default now belongs to the card's copy container and labels
inherit the existing light-theme palette; mixed-state and error-response axe
regressions cover all six theme/OS combinations. Original failed evidence remains
in PR #148; the corrected head passed all five gates. The release also preserves the
About story merged separately through #147 at `6dc548e`.

The owner explicitly authorized this public summary on October 14:
accessibility checks passed on iOS/Windows using Safari/Chrome, intended daily
emails arrive, and GitHub/Cloudflare MFA is enabled. These are owner-reported
observations, separate from assistant-run browser tests or private account inspection.
Exact device/browser versions and tested release revisions were not provided.
Token scope, WAF/recovery configuration, isolated negative-promotion execution and
independent failure-alert receipt remain separate unresolved acceptance.

## October 13 editorial and recovery documentation release

[PR #141](https://github.com/AlienX420710/alienx-smarthome/pull/141) corrected
the About page's retired Work-page reference. Its prepared and fetched published
source matched, and all five checks passed on the up-to-date head
`bcc39b6b29c8825e88cd24a92c6ff0fbff786947`. It merged as
`2aec513fa9b4c5b707ade80e8a2d92468207838e`. All five resulting-main gates,
fresh CodeQL and zero-alert policy, exact approved-main tag, Workers Build
115543779693, [push Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/38468309474)
and [post-Smoke Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/38469368234)
passed. Integrity checked both production hosts and live TLS protocols.

[PR #140](https://github.com/AlienX420710/alienx-smarthome/pull/140) corrected the
runbook's stale claim that recovery had never been performed. The October 3
compatible rollback and exact-revision recovery remain proven; the isolated
negative-promotion drill in #59 remains open. The docs-only PR passed pinned
formatting, link/anchor validation and all five checks on refreshed head
`4cb4570e3714e33e3b44cdf1cb2d09b3ebedff62`, then merged as
`cb497d002e1c8b8c188f8cfa1d88412c8f4201b2`. All five resulting-main gates,
fresh CodeQL and zero-open-alert policy, the exact approved-main tag and Workers
Build 115548194966 passed. [Push Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/38469477328)
and [post-Smoke Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/38470608851)
passed at that revision. Both production hosts served the exact revision. Live TLS
checks rejected TLS 1.0/1.1 and accepted TLS 1.2/1.3; CBC and static RSA suites
remain observed under #61.

Owner editorial acceptance (#62), account/TLS decisions (#61), physical-device
accessibility (#60), isolated deployment drill (#59) and broader engineering
parity (#122) remain open. No real inquiry or email was sent in these changes.

## October 13 dependency and repeated-build release

[PR #137](https://github.com/AlienX420710/alienx-smarthome/pull/137) merged as
`671209ce4b854c81ce711e88498613e47799366f` after all five required checks passed on
the up-to-date head `37ed60693cb2406204613d26845348f9048cc2db`. Paired Cleaning
#65 incorporates #66. Both repositories pin Astro 7.3.6, Cloudflare adapter
14.3.4, Playwright 1.64.0, axe-core 4.14.0, Prettier Astro plugin 1.1.1 and
Wrangler 4.149.0 with matching normalized lockfiles and shared engineering checks.
Final native Node 22 preparation passed 178 tests, both security scans, formatting,
build, target/type checks, Worker dry run and the zero-vulnerability dependency audit.
Every uploaded file hash and the fetched published-tree fingerprint matched the
prepared source. All five main gates, fresh Actions and JavaScript/TypeScript
CodeQL analyses and the zero-open-alert policy passed. The exact main SHA is
published to `alienx-ci-approved-main`; Workers Build 115259949847 succeeded.
[Push Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/38385867191)
and [post-Smoke Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/38386655739)
passed at that revision, including both production hosts and live TLS checks.
Personalized website confirmation work is preserved for continuation after closeout.

Local dependency validation exposed a repeat-build Windows image lock: decoding
an existing generated image left it cached and prevented its replacement. Shared
image preparation now disables the operation cache; a regression reproduces the
failure before the fix and checks two builds with existing output. The first
AlienX preparation passed 177 tests but failed image generation. The initial
local WebKit run passed 99 cases and failed 12 navigation checks under concurrent
audit load. An isolated single-worker navigation run passed 29 cases; the Contact
light keyboard case still exceeded the unchanged 30-second test limit. Both runs
and traces are preserved; this is not local browser acceptance. The unchanged
native Safari/WebKit and other browser gates passed on the published PR head.

The preceding documentation release #138 is verified at
`8b7997a4877c70a7c37c18e7f161e5681cd05727`: five main gates, CodeQL/zero alerts,
approved tag, push Smoke 38248169402 and post-Smoke Integrity 38249126912 with TLS
passed. Initial Workers Build 114810724573 failed with a deployment-API 504 at
12:27:49 UTC, Ray `a496187c4ba5f085-DFW`, despite the exact revision being live.
The owner's unchanged-main retry succeeded as Workers Build 114919879267.
Fresh read-only revision/integrity checks passed on both hosts after the retry.
The initial failure remains in #138. Broader parity and separate device/inbox/
account/recovery acceptance remain open.

## October 12 canvas and preparation release

[PR #135](https://github.com/AlienX420710/alienx-smarthome/pull/135) merged as
`4c5468f3b2d5b9947dd2259206552ad878777972`. All five required checks and CodeQL
passed on its up-to-date head `1e868b332428fdfa9f865fb461b11f074ad5630b`, including
native Safari, the unchanged WebKit canvas suite and isolated load diagnostics.
The body-positioned style boundary resolves the automated Contact blocker; the
earlier failed attempts below remain historical evidence.

Final Node 22 preparation passed natively on Windows: both security scans, all
177 regression tests, build, target/type checks, Worker dry run and zero dependency
vulnerabilities. The published tree matched its preparation fingerprint. The
portable npm launcher and executable-bit handling retain the mode/symlink tests;
all eight offline deployment approval/rejection scenarios remain enforced. WSL 1's
Worker allocation failure remains a host limitation, not a passing validation run.

All five main gates, both fresh CodeQL analyses and the zero-open-alert check
passed. [Release approval](https://github.com/AlienX420710/alienx-smarthome/actions/runs/38246260809)
published the exact merged SHA to `alienx-ci-approved-main`; Workers Build
114801195939 succeeded. [Push Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/38245432959)
and [post-Smoke Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/38246458807)
passed at that revision. This is the verified implementation release, superseding
the October 10 production revision and canvas blocker below.

Paired [Cleaning #75](https://github.com/Cassileigh/cleaning-by-cassi/pull/75)
merged as `be1fd8d5478608489f6c57b9e9cb155cc71862c4` after its own five PR gates.
Its final Linux preparation passed 170 tests and the published tree fingerprint;
shared-source comparison passed. Broader engineering parity (#122 / Cleaning #39),
physical-device, inbox, account and recovery acceptance remain open. No live form
submission or mail was sent during this work.

## October 10 resumed GitHub verification

PR #135 at `f3b1c12e92f8f8d17ecfab3e764e734c7153db3e` passed Quality,
Responsive, Accessibility and Lighthouse. WebKit job 114287913749 still failed
three Contact canvas comparisons while 108 cases and native Safari passed.
Removing the unused root animation did not fix the problem. Retained diagnostics
show the body/main style mismatch persists after capture with stylesheets enabled.
The PR remains blocked. [WebKit 326092](https://bugs.webkit.org/show_bug.cgi?id=326092)
describes stale ancestor styles around select insertion, a candidate explanation
requiring local reproduction rather than another speculative palette change.

Local pinned WebKit 2359 reproduced both the upstream select case and the real
Contact failure. A head-only style read did not repair Contact. A parser-blocking
body script after the CSS links corrected its root/body palette in the same
controlled comparison. The paired candidate adds shared `canvas-ready.js` at
both headers and includes it in peer verification; existing canvas assertions
remain unchanged. This is local evidence, not macOS CI or production acceptance.
October 11 local validation: both production builds and all eight unchanged
Contact canvas cases passed on Windows WebKit 2359. Cleaning's six Quote canvas
cases also passed. The source parity check passes. Windows `prepare:pr` cannot
launch npm (`spawnSync npm ENOENT`); full preparation uses an isolated Linux
checkout with Node 22 instead. These local results do not waive exact-head CI,
native Safari or independent production verification.

The Linux run passed 177 regression tests and both security scans, but AlienX
prerendering failed with `write EPIPE`: this host's WSL 1 cannot allocate the
Worker binary's required address space. Cleaning's full Linux preparation passed.
The paired preparation script now launches npm through its actual Node/CLI paths
and reads Git's executable bits from the index on Windows. Mode and symlink
regressions remain enforced. Native Windows preparation is required for the final
candidate; the failed Linux run is not passing release evidence.

October 11 GitHub refresh found unchanged main and PR heads. Scheduled Smoke
38141271932 and Integrity 38143502201 passed for AlienX's approved main; Cleaning
Smoke 38141656598 and Integrity 38143547948 passed for its approved main.

Production remains on approved `5054f18e0837ec1228c928b7e273dd79847b0575`;
[Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/38095594737)
and [Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/38089697226)
passed at that revision. Cleaning PR #74 is independently production verified at
`c19459468e5e13b03fda56b68a40bf4c33c2409c`: all five main gates, both CodeQL
analyses, zero-alert policy, exact-SHA approved ref, Workers Build 114290853647,
Smoke 38078152292 and Integrity 38078676194 passed. This supersedes Cleaning #73
below. Broader parity, physical-device, inbox, account and recovery acceptance
remain open. No live mail was sent.

## October 10 fresh GitHub continuation

Cleaning PR #73 is production verified at
`8ea160addc9a3bddf8dfa89f554215a42be44a39`: all five main gates, fresh
CodeQL and zero-open-alert policy passed, release approval succeeded and
Workers Build 114222899863 passed. [Push Smoke](https://github.com/Cassileigh/cleaning-by-cassi/actions/runs/38055038791)
verified the exact revision at 13:22:38 UTC; [Integrity](https://github.com/Cassileigh/cleaning-by-cassi/actions/runs/38055479956)
verified both hosts at 13:23:12 UTC. This supersedes the missing-scan/deployment
blocker below; the original failed runs remain historical evidence. Scheduled
Smoke 38063627078 also passed. Heartbeat inbox receipt and account/device/recovery
acceptance are separate and remain open.

AlienX #135 f15a219 passed four required gates; WebKit job 114221801365
failed three Contact canvas comparisons (108 passed), while native Safari passed.
The retained screenshot is styled, but the original computed body style reports
transparent background and no inherited palette. The buffer-only JSON attachment
was not present in the uploaded test-results directory with the line reporter.
Both repos now write the diagnostic JSON to disk before attaching it, retaining
the original assertions and measurements. AlienX removes the unused registered
root-gradient property/transition and palette leftovers after the opaque-canvas
migration; no painted surface references them. Whether this removes the WebKit
mismatch still requires fresh CI; it is not a confirmed browser root cause.
Paired work continues in AlienX #135 / Cleaning #74. No live mail was sent.

## October 9 repeated-failure audit — remediation candidate

October 10 follow-up: both full local Node 22 preparations passed and the
published trees matched their validated fingerprints (AlienX #135 f182d1ea,
Cleaning #73 a14cfe28). AlienX passed four required PR gates, but WebKit job
114219507443 still failed four Contact canvas comparisons (107 passed).
Document/load readiness was insufficient; the root retained its theme while
the body reported transparent background, normal scheme and no inherited canvas
variable. Do not merge or claim that cause fixed. Shared capture tests now retain
the failing screenshot and post-capture style diagnostics before asserting the
original measurements; neither recapture nor changed observations erase failure.
Cleaning's remaining browser gates and both main release chains remain pending.

Reachable branches, tags and all PR heads contain 866 AlienX and 401 Cleaning
commits. The API lists 104 AlienX and 46 Cleaning PRs, including closed/unmerged
work. Paginated failed-run inventory returned 461 AlienX and 167 Cleaning runs;
606 failed-job logs were retrieved across those runs. These are retained failed
runs, not a count of defects or every historical push: deleted/unreachable work,
provider-internal logs and earlier failed attempts in currently successful runs
are outside that inventory. Intentional canaries are not product regressions.

AlienX had 80 failed Source formatting steps, including deliberate diagnostic
failures; 65 logs contained Prettier style-failure evidence. Cleaning had 11 failed
Source formatting steps plus its October 6 combined preflight formatting failure.
History repeatedly shows formatter-preview commits, guessed whitespace repairs,
and follow-up removal of diagnostics. That is a final-byte execution failure;
adding more prose instructions alone does not enforce validation. Existing pinned
format/preflight contracts remain; the new preparation command records the checked
source fingerprint, invalidates it on later edits, and compares a fetched published
commit to those bytes. It is local evidence, not a substitute for trusted CI.

Other repeated categories include install/dependency failures, actual browser and
contrast defects, trace-capture failures, deployment-target/provisioning incidents,
missing fresh security scans, and live revision waits. Earlier repairs and their
failed evidence remain below; do not reapply old work or classify every red check
as an application compile failure. Full non-content parity remains open in
AlienX #122 / Cleaning #39; the shared allowlist is not a full-file inventory.

Cleaning main e54c1e5b4a761cf4f5d706de820faba9177f64fa passed its five application
gates but security job 113325172611 timed out waiting for Actions CodeQL.
Run 37781416664 is failed while Actions job 113325175290 is listed queued with no
steps. A targeted failed-job rerun returned HTTP 403, "This workflow run cannot
be retried". Its Workers Build failed; provider-internal logs are unavailable
through this connector, so its exact internal failure is not inferred. Repeated
Smoke/Integrity checks have not observed that revision. A new legitimate candidate
must independently produce both fresh scans, security approval, provider deployment,
and exact-revision Smoke/Integrity. No wait, alert policy or deployment guard is
weakened. The owner can inspect the failed CodeQL run and Cloudflare build if the
same missing scan persists after a new push.

AlienX #135 head 884d28dd failed five WebKit Contact root/body comparisons;
its body reported transparent and no inherited palette while the root was styled.
The candidate moves the Contact script inside its HTML body and makes shared
capture readiness wait for load, fonts and two rendered frames before measuring.
This is a candidate addressing document/readiness defects, not proof of a WebKit
root cause; all existing color/opacity assertions remain unchanged. Local WebKit
could download but could not launch due to missing host libraries; dependency
installation failed on restricted setgroups. Native macOS CI remains required.
PR #136's axe-core 4.14 checks found label-content-name-mismatch in the command
button and footer wordmark. Their accessible labels now retain their visible text;
the dependency update still needs fresh independent checks after the repair.

No real form/mail test, private provider inspection or production drill was run.
Docs: updated state and operations; release/device/account/owner acceptance stays
open until its own evidence exists. These changes are not yet production accepted.

## October 7 sitewide capture repair — candidate

October 8 owner update: restored README live-site/contact, workflow and dynamic
stack badges. Paired explicit healthRecipient transport leaves AlienX's recipient
unchanged and allows Cleaning's owner-directed operational-only recipient change
without redirecting customer/business form mail. No manual messages were sent.
Latest WebKit failures at 77a7b49 remain unresolved evidence; Contact palette
variables now belong to its main container instead of globally mutating body.
Shared canvas diagnostics include effective scheme/palette in any mismatch.
All assertions remain intact; fresh CI and exact-main deployment remain required.

October 8 Cassi continuation: #135 head 6fa4950 passed Quality, Responsive,
Accessibility and Lighthouse but failed Safari on six system-theme Contact
root/body comparisons. Shorthand background inheritance returned a transparent
body; shared canvas now assigns background-color and background-image explicitly.
The owner also requests the Turnstile presentation fix: use flexible width when
the container has 300px available, compact only below that; follow saved AlienX
themes and rerender only when size class or theme changes. Shared lifecycle and
browser regression coverage are paired with Cleaning. Provider challenges and
original-device acceptance remain unverified; no real form/mail sends.
Follow-up e88b281 passed the widget regression but WebKit still found stale white
Contact body colors in two system-dark captures (109/111 cases passed). The canvas
now selects from constant site palette colors with light-dark() on each element,
using the effective color-scheme instead of the inherited dynamic palette alias.
The original declaration remains a fallback for older browsers. All equality and
opacity assertions remain mandatory; fresh exact-head CI is required.

October 8 continuation: initial #135 head b1b83f8 failed accessibility job
113056920395 on homepage/About muted text and Status disclosure/runtime text.
The palette correction darkens light-mode labels and lightens dark runtime labels.
WebKit job 113056919922 also observed different root/body colors on system-dark
Contact at 820px. The shared body now inherits the root's painted background;
the exact WebKit invalidation cause is not established. Existing full-page
assertions and accessibility thresholds are unchanged; fresh CI remains required.
Shared Smoke concurrency now separates event types after Cleaning's scheduled
run 37693642363 cancelled push run 37693468744, preventing post-Smoke Integrity.
Paired regression tests retain exact-revision and trusted-push requirements.

The owner requests AlienX #134's capture fix across every URL on both sites.
A shared opaque html/body canvas replaces route-specific transparent root gradients;
site palettes, artwork and content remain separate. Full-page Chromium/WebKit
coverage now includes every configured HTML route, receipts, policies and error
pages in both themes and multiple widths. Captures are retained for seven days.
AlienX also replaces the homepage call-to-action's radial wash with an opaque
linear gradient and extends readable light header/footer accents across routes.
These are candidate changes; original-device iOS Full Page results and independent
production verification remain pending. Existing security/release gates and all
unresolved parity, device, account, recovery and business findings remain open.

## October 7 contact and smoke freshness repair — verified

PR #134 merged as `5054f18e0837ec1228c928b7e273dd79847b0575`.
All five main gates, fresh CodeQL and zero-open-alert policy passed; the
approved-main ref matches this SHA. Workers Build 113045074910 succeeded.
[Push Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/37694364013)
verified both hosts and the final exact revision at 22:17 UTC October 7;
[Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/37695217776)
passed both hosts and TLS protocol acceptance at 22:18 UTC. This closes the
implementation's candidate release caveats below, not original-device acceptance
or the separate sitewide #135 candidate. Cleaning's recovered #52 release is
independently recorded in its register. No real mail or private account operation.

Cleaning's documentation release d9de7bedfaba3a920beba7af06885e7a201cfa53 passed
all five main gates and Workers Build 113019952521. Smoke 37686977369 passed
cache-busted Integrity on both hosts, then its bare final release URL returned
previous revision 8fc826f8cc60f879ddffeb5947d990786fc07355 at 21:13:03 UTC.
Cleaning #50 retains this failure. The exact cache/edge cause is not established.
Shared Smoke now requests fresh responses consistently; mocked regression proves
the final mismatch still fails. This candidate requires independent PR/main and
production verification. No gate, threshold, mail or account control is weakened.
Remaining parity and owner/device/account/recovery findings stay open.

The owner-requested contact layout repair is also a candidate: stacked full-width
form, row-owned spacing, aligned input/select sizes and an opaque themed canvas.
The screenshot's oversized circle is consistent with gradient capture rendering,
but the exact iOS cause is not proven. Chromium/WebKit layout and full-page captures
are automated coverage; the original device's Full Page result remains unverified.
Initial PR #134 CI found a 4.5px native WebKit control-height difference and
insufficient light-mode header/footer brand contrast on the opaque canvas.
The follow-up sets explicit equal control heights and uses dark green/orange
accents on light contact backgrounds. Original failed checks remain evidence;
acceptance requires fresh checks on the corrected head without weaker thresholds.

## October 7 shared challenge widget — verified

The common Turnstile lifecycle now handles duplicate loads, page-swap cleanup,
stale callbacks and provider reset/remove errors. Site actions, response fields,
widget presentation and security feedback remain explicit adapter inputs. Shared
unit and browser regressions are included in the existing mandatory gates and
peer comparison. PR #131 merged as `5619ef7890e10eb62fb95fb899285f34baeba975`.
All five main gates, fresh CodeQL and zero-open-alert policy passed; the approved
ref matched this SHA and Workers Build 112767843041 succeeded.
[Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/37613186179)
attempt 1 saw the exact revision at 11:25:43 UTC but failed six seconds later on
unavailable `/turnstile-engine.js`, opening #132. The unchanged release passed
scheduled Integrity 37632472747 on both hosts at 13:56 UTC. That recovery evidence
justified one Smoke recheck, which passed; subsequent
[Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/37634327077)
passed. The original failure remains evidence; its precise edge/rollout cause is
not established, and no gate or retry policy was weakened.
This supersedes the navigation release below as the verified implementation.
The owner-approved personalized website confirmations are still pending; pricing,
Cloudflare changes and new confirmation emails are outside that feature scope.
Broader form/UI
parity (#122 / Cleaning #39) and all owner/device/account/recovery gaps remain open.
No live form submission, replacement heartbeat or private account operation was run.
This evidence-only documentation follow-up needs no recursive state update.

## October 6 shared navigation release — verified

Both sites now use the same navigation-rail and command-trigger implementation.
It reveals the active link after layout/font/page lifecycle changes without moving
document scroll or keyboard focus, disconnects stale observers during page swaps,
and binds global listeners once. Unit coverage includes stale callbacks, manual
scroll preservation and command-opener focus. PR #129 passed all five exact-head
gates and merged as `9dcf7086f252eb2a2852d3f329b177a5411a1fc2`.
All five main gates, fresh CodeQL and zero-open-alert policy passed. The release
approval ref matched this SHA and Workers Build 112626314168 succeeded.
[Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/37569473142)
and [Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/37570048440)
verified this exact revision on both production hosts, including TLS protocol
acceptance. The expanded migrated-component peer comparison also passed locally.
This was the verified implementation release on October 6; broader UI/schema parity in
#122 / Cleaning #39 and owner-dependent acceptance remain open. CBC/static-RSA
cipher observations are not closed by TLS protocol success. No real inquiry,
replacement heartbeat, private account inspection or recovery drill was performed.
This evidence-only documentation follow-up needs no recursive state update.

## October 6 shared application engine — verified

The paired application changes consolidate Worker/mail/heartbeat adapters, status
readiness and method handling, and common form stream/abuse/verification/retry
primitives. AlienX now rejects malformed limiter bindings as unready; both status
routes preserve restrictive API headers through middleware. Site forms, recipients,
confirmation permissions and retry identities remain separate explicit inputs.
PR #127 merged as `8797051da822f3adbcc1101341436d006d36f59c`.
All five exact-main gates, fresh CodeQL and zero-open-alert policy passed;
the approved-main ref matched this SHA and Workers Build 112622039338 succeeded.
[Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/37568068540)
and [Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/37568661820)
verified this revision on both hosts, including TLS protocol acceptance.
Parent #122 stays open for UI behavior, remaining route/schema extraction and
full parity inventory beyond the migrated-component allowlist. All existing
owner/device/account/recovery acceptance gaps remain open; no real mail test or
private account operation was performed.

## Requested website policies — released

The owner confirms personal operation in Wisconsin and no marketing use of
inquiries. The requested Privacy Policy and Terms of Service add contact-form
and footer links using Cleaning's notice placement as a reference. Copy describes
the actual form fields, Cloudflare/Turnstile, Resend, saved preferences and
mailbox retention without inventing a deletion deadline or delivery guarantee.
Existing inquiry consent, validation, security and recipients are unchanged.
These are website terms, not a paid-project agreement or attorney-reviewed legal
advice. PR #128's policies are included in the fully verified #129 release above,
including route, link, browser and production integrity coverage. This scoped
owner request does not close #62's broader editorial acceptance or other
unresolved closeout findings.

## October 6 diagnostic parity follow-up — verified

The manual WebKit runner and workflow now share one implementation, retaining
traces, screenshots, preview logs and baseline failure semantics in both repos.
Regression coverage blocks external requests/local writes and verifies altered
modes cannot count as release acceptance. The peer verifier now covers this
previously omitted tool and workflow. PR #125 passed all five exact-head gates and
real macOS WebKit diagnostics, then merged as
`a2f3d1cf2a0883112748f8adb123502c71583c41`. All five main gates, fresh CodeQL and
zero-open-alert policy passed. Release approval published this exact SHA and
Workers Build 112467491484 succeeded. [Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/37520714103)
and [Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/37521448579)
verified this revision on both hosts, including TLS protocol acceptance. Full
application parity and owner-dependent checklist items stay open. No real mail or
account/recovery operation was performed. This evidence-only follow-up needs no
recursive state update.

## October 6 shared infrastructure release — verified

PR #123 merged as `c192e08bb22b662f6a79c866369016a570492ff2`.
All five exact PR-head and main checks passed, including native Safari, WebKit,
rendered-text contrast and all three Lighthouse samples. Main's fresh CodeQL
analysis and zero-open-alert policy passed. [Release Approval](https://github.com/AlienX420710/alienx-smarthome/actions/runs/37473354502)
published the approved-main ref for this SHA. [Workers Build](https://github.com/AlienX420710/alienx-smarthome/runs/112302626579)
succeeded; [Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/37472612533)
and [Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/37473492323)
verified the exact revision on both production hosts. Integrity also passed the
live TLS protocol checks. This supersedes the earlier release evidence below.

The release shares framework configuration, revision metadata, security headers,
release approval, security/code-scanning checks, integrity/SEO, production
Smoke/TLS, image processing, monitoring, browser tooling and normalized dependency
locks with Cleaning #41. Explicit site inputs retain business identity, routes,
form schemas, recipients and rendering requirements. The peer comparison passes
for the migrated components; it does not prove that every application file is
identical. #122 / Cleaning #39 remain open for remaining application-level
implementation differences (including form middleware/status handlers and manual
browser diagnostics), plus each site's independent release acceptance.

The initial migration exposed incorrect Safari layout and heading-contrast test
assumptions. The shared tests now enforce the configured responsive layout and
measure rendered text against painted backgrounds under the actual CSP. They
also found a real low-contrast light-theme status accent, fixed using the existing
dark brand green with sufficient selector specificity. Browser fixtures cover
readable/unreadable text and gradients. No quality threshold or CSP was weakened.
Dependency audit findings were patched with smol-toml 1.9.0 and source-map-js 1.2.2;
no audit exceptions were added. Local browser installation remained unavailable;
passing browser evidence comes from exact-revision CI, not a local claim.

Shared scheduled-mail cleanup cancels failed response bodies best-effort without
changing retry disposition, recipients, timing or stable keys. Mocked error-path
coverage sends no mail. Cleaning's field-error work and release acceptance remain
owned by its #35/#36; peer deployment is not transferable evidence.

#59 isolated recovery, #60 physical-device acceptance,
#61 account/TLS-cipher disposition, and AX-010 / #62 owner editorial
acceptance remain open. Production TLS protocol success is not private account
or exhaustive cipher evidence. No real inquiry, replacement heartbeat, mailbox
inspection or production recovery drill was performed during this continuation.
This evidence-only documentation closeout needs no recursive state update.

## October 5 engineering alignment — released, full parity still open

The owner requires identical engineering except for site content/configuration.
The first paired preflight repair is merged. Earlier main
`3dbf0542be8082a4973996ab35b2fe4786ad3505` passed all five gates and
code-scanning policy, [Release Approval](https://github.com/AlienX420710/alienx-smarthome/actions/runs/37362119608),
Workers Build, [Smoke](https://github.com/AlienX420710/alienx-smarthome/actions/runs/37361587769),
and [Integrity](https://github.com/AlienX420710/alienx-smarthome/actions/runs/37362184149).
The latter verified that exact revision on both production hosts and TLS protocol
acceptance. This supersedes the October 3 release below. Full non-content parity
is still open in #122; the later verified #123 release is recorded above.

## Previous verified release

October 3, 2026: main `81e219fc0e9e13dad669e77d5d2508c32eb75908`
(PR #119) was the fully verified production release on that date. All five required main
gates and current code-scanning policy passed. Release Approval run
[37146953634](https://github.com/AlienX420710/alienx-smarthome/actions/runs/37146953634)
succeeded for this exact SHA. Cloudflare Workers Build
`487c0a70-295b-4581-adb3-83f670b7c681` succeeded and published Version ID
`8126be09-38da-45f2-b06a-32a210cea9bd`.
[Push Smoke 37146883118](https://github.com/AlienX420710/alienx-smarthome/actions/runs/37146883118)
verified that exact pushed revision live, checked both production hosts and the public
status endpoint, and completed successfully. It was followed by
[Integrity 37147118752](https://github.com/AlienX420710/alienx-smarthome/actions/runs/37147118752),
which also completed successfully for the same main revision. Skipped Operator Alert
invocations after successful workflows are expected; the controller creates an issue
only when a watched workflow actually fails.

PR #94 replaced private ChatGPT/provider-history monitoring with a trusted
GitHub-native operator-alert controller. The controller validates same-repository
workflow origin, has only `contents: read` and `issues: write`, and does not execute
event-supplied source code. Controlled PR #95 changed only `.github/alert-canary`;
`AlienX Alert Canary` run 37083084058 failed intentionally and trusted controller
run 37083095061 automatically created operator-alert issue #96 with the exact run
ID and SHA. The canary did not access production, mailbox contents, Resend/provider
history, credentials or customer data. #96 and the unmerged canary PR were closed
after evidence capture. Together with the previously recorded natural heartbeat,
provider delivery, inbox receipt and authorized full inquiry evidence, this closes
#58 / AX-017. The privacy boundary is explicit in the release runbook.

## October 3 production recovery incident — resolved

PR #99 / main `9bc53a6c7aa421faf4e49ca11a78f39357940e07`
added an account-level recovery drill that was intended to remain isolated from
production. That isolation failed. Scheduled Production Smoke run `37088364101`
requested `https://alienxsmarthome.com/` at 2026-10-03 02:02:26Z and received
HTTP 200 `application/json` containing the recovery-drill baseline payload instead
of the AlienX HTML application. The trusted Operator Alert controller opened #100.
This remains failed safety evidence for #59, not successful negative-promotion
acceptance.

PR #105 removed the recovery drill from the production deploy command, removed its
enable marker, Worker, executor, regression test and Wrangler config, and restored
the pre-#99 fail-closed deployment rehearsal. It merged as main
`35471a63ffeed3883a4c94b893091c3b1b4fa58b`. All five exact-main gates passed and
Release Approval run `37089458826` published `alienx-ci-approved-main` for that exact
SHA, but Production Smoke run `37089212686` exhausted its 15-minute exact-revision
poll without observing the remediation revision. The repository repair was correct,
but the Cloudflare deployment had not completed.

The site was restored by an authorized Cloudflare rollback to known-good Version ID
`6533994e-f989-4677-885f-e4b63252d2b0` from PR #94. Subsequent failed Workers Builds
were traced to a separate deployment blocker rather than the removed recovery drill:
Astro's Cloudflare adapter automatically enabled an unused `SESSION` KV binding, and
Wrangler attempted to create `alienx-smarthome-session`. Cloudflare rejected that
provisioning request because a namespace with that account/title already existed
(API code 10014).

PR #119 set `session: false` in `astro.config.mjs` and added regression coverage so
the unused session binding cannot silently return. Its PR-head Cloudflare build
`bdb59ef7-cc7b-453c-82f5-7fa362817f4a` succeeded as Version ID
`2bf401ae-8f94-4377-b456-e8c0d3a94daa`. After merge, production build
`487c0a70-295b-4581-adb3-83f670b7c681` succeeded as Version ID
`8126be09-38da-45f2-b06a-32a210cea9bd`; push Smoke verified exact live revision
`81e219fc0e9e13dad669e77d5d2508c32eb75908`, and Production Integrity passed.
Incident #102 and the stale incident/recovery Operator Alert issues were closed after
that proof chain completed.

The acceptance audit keeps #58 and #63 closed with their existing evidence. #59 was
explicitly reopened because PR #99 violated its safety constraint and cannot satisfy
the required isolated negative-promotion exercise. #60, #61 and #62 also remain open;
#61 retains private account-side MFA/recovery, credential/API-token scope, applicable
WAF/security controls and private security/failure alert receipt. #62 remains
intentionally last.

## October 2 fresh review and scoped engineering closeout

Base main `adb8d5d9f5af7a0bfd074e44eaf119ecd5bcff1d` (documentation closeout
PR #90) passed all five current push workflows, CodeQL/current-alert policy,
Release Approval 37060481928, Workers Build
`527d3078-ae65-4751-bb65-bf4fef611d97` (version
`9f5872cf-210c-4a78-aeac-23fc02254284`), Smoke 37059979712 and
Integrity 37060590181; scheduled Integrity 37071337299 also passed.
The initial fresh review found review-thread resolution disabled. After the
owner's October 2 settings change (saved at 18:26:41 America/Chicago), the
connector independently verified ruleset 23059349 with
`required_review_thread_resolution: true`.
The rule remains active on the default branch and still requires PRs, all five
existing checks attributed to GitHub Actions (integration 15368), strict freshness,
no deletion/force-push, an empty bypass list and `current_user_can_bypass: never`.
This satisfies #63 / AX-011's live-setting acceptance; #63 is closed. The owner's
standing no-interactive-GitHub-login instruction is maintained in AGENTS.md.
Fresh local baseline checks passed: locked install, formatting, 94 unit tests,
source and reachable-history audits (988 text blobs), zero dependency findings,
zero type errors/warnings, build and Worker dry run. Direct live inspection from
this environment was blocked by DNS resolution; CI evidence is separate.

PR #91 completed the scoped engineering work for #64/#65, with all five PR
gates and its exact-main production chain. Updated local checks passed
103 unit tests, formatting, source audit, zero type errors/warnings, build and
Worker dry run. Local browser installation failed with a truncated archive;
actual browser coverage passed in CI and is not presented as local execution:

- Removed 76 selector entries used only by retired Work/Experience/Technology
  page identities (7,275 source CSS bytes), plus three obsolete preference route
  mappings. Active components, theme overrides and reduced-motion rules remain.
  Obsolete mappings could overwrite the server error identity for those URLs;
  unit and four-theme browser coverage now include the retired routes.
- Retained Lighthouse reports by invocation and attempt, including error text when
  the CLI writes no report. Fixed sample counts and score budgets remain unchanged.
  PR #93's initial Lighthouse run 37078004491 then hit two consecutive
  `NO_NAVSTART` trace-recording errors on `/about/` sample 2 while Wrangler served
  the route with HTTP 200 and every completed score met its committed budget. The
  runner therefore allows at most two retries (three total attempts) only for
  recognized trace-capture errors. Score failures, missing reports and unrelated
  errors still fail without retry; executable runner tests cover single-retry
  recovery, two-retry recovery and the bounded ceiling.

This engineering tranche does not certify all CSS as unused or close account,
physical-device, owner-content or rollback/recovery acceptance. #58 and #63 are
closed; Beta Closeout issues #59, #60, #61 and #62 remain open. #62 remains
intentionally last.

## Historical beta acceptance register

September 30 local comparison (historical baseline): npm ci, all-severity npm audit (zero findings),
88 unit tests and repository/reachable-history scans passed locally. fast-uri
3.1.8 remains in the lockfile; its previous advisory is remediated, not open work.
Build/browser evidence above is exact-main CI, not a new local browser run.

The October 18 disposition above supersedes this register's open acceptance
requirements. These rows preserve the historical evidence, not active release
blockers. Local tests, CI, live revision, provider acceptance/delivery, inbox receipt
and human/device acceptance remain distinct. Do not invent a release version.

| ID     | Disposition                                              | Evidence or remaining acceptance                                                                                                                                                                                 |
| ------ | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AX-001 | Verified at d8bf0d3                                      | Parsed frame/resource CSP checks reject missing and weakened policy.                                                                                                                                             |
| AX-002 | Verified at d8bf0d3 / 4a51a7e                            | Candidate and exact-revision post-Smoke Integrity remain separate.                                                                                                                                               |
| AX-003 | Verified; PR #53 repair deployed                         | Three fixed Lighthouse samples, median performance, minimum other scores; no retry-until-green.                                                                                                                  |
| AX-004 | Verified at e69c280                                      | Three obsolete manual CSP hashes removed after emitted-byte mapping.                                                                                                                                             |
| AX-005 | Recovery drill failed isolation; acceptance open         | PR #99 replaced the production response with drill JSON. Incident #102 is resolved, but a genuinely isolated negative-promotion test with retained rejection evidence is still required.                         |
| AX-006 | Compatible recovery proven; #59 still open               | Authorized rollback restored production; PR #119 then deployed exact main `81e219fc` with successful Cloudflare build, exact-revision Smoke and Integrity.                                                       |
| AX-007 | Verified at e69c280                                      | Required sanitized reachable-history scan; heuristic, not exhaustive certification.                                                                                                                              |
| AX-008 | Owner device results reported; version record incomplete | Owner reports accessibility checks passed on iOS/Windows using Safari/Chrome. Exact device/browser versions and tested release revisions were not supplied; no new-candidate acceptance is inferred.             |
| AX-009 | Scoped cleanup verified in PR #91                        | PR #77 consolidated routes; PR #91 removed 76 exclusive retired-route selectors and obsolete mappings. Active/dynamic theme and component behavior remains covered.                                              |
| AX-010 | Owner editorial acceptance open; last                    | Factual consolidated homepage/About copy is deployed; explicit owner editorial/public-contact acceptance remains intentionally last.                                                                             |
| AX-011 | Verified and closed October 2                            | Ruleset 23059349 requires PR/five Actions checks, strict freshness, no bypass. Required review-thread resolution is enabled; owner save at 18:26:41 America/Chicago subsequently verified through the connector. |
| AX-012 | Repository controls verified; account acceptance open    | Security/quality policies, all-severity audit, workflow/history gates remain verified; #61 is reopened for private MFA/recovery, credential scope, WAF/security controls and private alert receipt.              |
| AX-013 | Verified at e3b8e89                                      | Exact-main fresh Actions/JS/TS analyses and zero open code-scanning alerts; private Dependabot/secret inventory is separate.                                                                                     |
| AX-014 | Repository tranche verified in PR #47                    | Headers/static checks, sanitized analysis errors/warnings and offline deployment rehearsal; account scope remains open.                                                                                          |
| AX-015 | Verified at f67c91c                                      | Mandatory edge limiter, strict honeypot/Turnstile success and safe logs; live email evidence is recorded separately.                                                                                             |
| AX-016 | Live TLS verified; account acceptance open               | PR #98 continuously verifies TLS 1.0/1.1 rejection and TLS 1.2/1.3 acceptance. CBC/static-RSA compatibility remains observational; #61 retains the private account-security work.                                |
| AX-017 | Verified and closed October 3                            | Natural heartbeat and authorized inquiry delivery/receipt are proven; the GitHub-native controlled canary proved independent operator-alert creation without mailbox/provider-history access.                    |

Branch cleanup is unverified. Re-enumerate remotes, confirm each temporary head is
merged before deleting it, and retain active PRs and alienx-ci-approved-main /
alienx-ci-rejected-main tags. Future releases need their own five exact-head gates
and exact-main approval/build/Smoke/Integrity chain.

## Production-readiness priorities

The formal beta acceptance scope is retired by the October 18 owner decision.
The table below is a historical operator checklist, not an active release gate.
Only schedule these exercises when there is a concrete operational need; no
production outage, new mail send or private-account inspection is required to
close this repository tracker. No account-security certification is claimed.

| Priority / finding  | Next action and completion evidence                                                                                                                                                            | Responsible role                  |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| P1 — AX-005, AX-006 | Production is healthy. Execute the negative-promotion drill only on a verified isolated test Worker; retain exact rejected/recovered version evidence.                                         | Cloudflare operator + engineering |
| P1 — AX-008         | Execute the existing real-device/VoiceOver/keyboard/touch/zoom protocol and fix actual failures.                                                                                               | Human tester + engineering        |
| P1 — AX-016, AX-012 | Reassess TLS cipher findings and privately verify MFA/recovery, credential scope, WAF and private alerts. Record fixes or justified acceptance; scanner heuristics are not confirmed exploits. | Account owner/operator            |
| P1 — AX-010, final  | Owner accepts factual Work/About content and public contact/privacy expectations only after the other Beta Closeout issues are resolved.                                                       | Jordan                            |

AlienX adopted the coordination protocol through [PR #55](https://github.com/AlienX420710/alienx-smarthome/pull/55)
on September 30. The linked Cleaning PR #28 remains independently owned;
this review does not certify the peer project's current release state.
Branch cleanup is housekeeping after confirmed merge, not a production blocker.

## Historical comparison with Cleaning

Peer baseline: Cleaning main `6b154ec319d6728c0764df9f0301c0910fbc4eba`.
Its [local register](https://github.com/Cassileigh/cleaning-by-cassi/blob/main/docs/project-state.md)
owns its remaining work; this table records AlienX's adoption decisions.

| Concern      | Comparison and AlienX disposition                                                                                                                                                                                                                                      |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Release      | AlienX's latest verified production release is PR #119 / main `81e219fc`, with successful Cloudflare publish, exact-revision Smoke and Integrity. Incident #102 is closed. Cleaning's release state remains independently owned.                                       |
| Forms        | Both enforce Turnstile, edge limits, bounded payloads, validation and idempotency. AlienX's JSON inquiry and Cleaning's multipart quote/customer confirmation serve different needs; retain both contracts.                                                            |
| Lighthouse   | AlienX captures CLI stderr; Cleaning's missing-report path was reproduced as ENOENT before retry. Share PR #53 as evidence, leave the repair to independent Cleaning validation. Fixed three-sample versus single-sample policies remain local.                        |
| Mail         | Both schedule 05:00 Chicago using two UTC candidates and bounded retry. Both use a direct Resend request with the platform's default redirect behavior; sender, recipient, payload and confirmation contracts remain project-local. No live test permission transfers. |
| CSP/status   | AlienX uses generated CSP hashes and a richer status view; Cleaning uses external same-origin styles and generic readiness. Neither architecture difference alone proves a vulnerability. Keep local integrity contracts.                                              |
| Dependencies | Runtime dependency pins match. Wrangler/Prettier versions, parse5 usage and Undici override scope differ; both current audits are clean. No upgrade solely to make versions identical.                                                                                 |
| Operations   | Both lack complete current owner/account/device evidence in this review. Shared procedures cannot substitute for each site's receipt/recovery records.                                                                                                                 |

Review limits: the October 3 alert-canary closeout used GitHub/repository/CI evidence
only. No mailbox or provider-history access was used for that proof. No private
account inspection, physical-device test or complete penetration test was performed
in that closeout pass. Historical provider/mailbox evidence below remains attributed
to the previously authorized October 2 checks; it is not permission for future access.

## External evidence boundaries

September 29 SSL.org browser scans on both hosts showed trusted matching
certificates, complete chains and old-protocol rejection. CBC/RSA results remain
heuristics, not confirmed timing attacks. See the pinned scan record below.
Cloudflare account inspection remains separate from public/repository evidence. A
compatible production rollback and subsequent exact-main recovery are now proven by
the October 3 #119 chain, but no successful isolated negative-promotion exercise has
been certified for #59. September 29 provider inspection found no natural heartbeat.
October 1 provider inspection confirmed the sending domain is verified and historical
inquiry delivery through September 26. On October 2, the natural 05:00 America/Chicago
heartbeat produced a provider event at 10:01:06.243Z marked delivered, and the site
owner confirmed inbox receipt. An authorized production inquiry produced a provider
event at 03:48:49.978Z marked delivered, and the site owner confirmed receipt of that
same customer-facing message. The heartbeat was not replaced by a manual send.

On October 3, controlled PR #95 supplied the final AX-017 failure condition without
email or provider access. `AlienX Alert Canary` run 37083084058 failed intentionally;
trusted default-branch `AlienX Operator Alert` run 37083095061 succeeded and created
issue #96 containing the failed workflow/run/SHA evidence. The canary changed only
`.github/alert-canary`, was closed without merge, and did not modify production.
Provider and mailbox data are private operator evidence: do not enumerate connected
Resend metadata, mailbox contents or customer messages through ChatGPT/GitHub Actions.
Any future private provider/account inspection requires explicit case-specific owner
authorization.

## Next work and coordination

The latest verified release is recorded at the top of this register; the October 3
`81e219fc0e9e13dad669e77d5d2508c32eb75908` release is historical evidence.
The former #59–#62 acceptance sequence is retired as not planned. Modernize
components only for concrete
semantics, responsiveness, lifecycle or measured performance. Work, Experience, Lab
and Technology are consolidated into the homepage; do not recreate standalone
destinations without a concrete customer/navigation need. AlienX is a showcase and
possible future business, not an established LLC. Editorial corrections should
identify specific inaccurate copy rather than reopen a blanket sign-off task.

Both owners' chat sessions can work on either repo under the local
[coordination agreement](../AGENTS.md#cross-project-coordination). Each project
owns its own decisions and acceptance; use linked local issues/PRs for tasks.

The former central log is retired. Historical IDs and dispositions remain in the
[final log snapshot](https://github.com/AlienX420710/alienx-smarthome/blob/640062d13e9de63b1160137cc01bfd8f3b2d23bf/docs/chatgpt-communications.md). AX-20260929-shared-brain-01's central-log design is
superseded by equal-repo coordination. AX-20260929-closeout-boundaries-01 remains
covered by local email rules. AX-20260930-cassi-review-received-01 records receipt
of Cleaning PR #26's review, not a fabricated reply; CBC-20260929-handoff-01
remains historically unsent (write 403).

AX-20260929-lighthouse-stderr-01 was reproduced as CBC-12 and subsequently repaired
and verified in Cleaning #28/#31, as recorded in
[Cleaning's register](https://github.com/Cassileigh/cleaning-by-cassi/blob/main/docs/project-state.md#cross-project-coordination).
The earlier pending handoff is historical. The September 30
Cleaning homepage score failure is separate from the stderr investigation.
Consolidation does not close external, runtime or device acceptance.

## Historical evidence and consolidation map

The pre-cleanup snapshot is pinned to `152abcf087f13628bb31c224edd1c73db49cdacc`. These are historical documents,
not current instructions. Git history is unchanged; every removed file is
recoverable. Read the relevant evidence instead of restoring whole audits to
startup context. The current register retains unresolved findings and failures.

| Previous document                   | Preserved snapshot                                                                                                                            | Current owner                                           |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `README.md`                         | [Read](https://github.com/AlienX420710/alienx-smarthome/blob/152abcf087f13628bb31c224edd1c73db49cdacc/docs/README.md)                         | [Repository index](../README.md)                        |
| `ai-audit.md`                       | [Read](https://github.com/AlienX420710/alienx-smarthome/blob/152abcf087f13628bb31c224edd1c73db49cdacc/docs/ai-audit.md)                       | This register; detailed history remains in the snapshot |
| `ai-context.md`                     | [Read](https://github.com/AlienX420710/alienx-smarthome/blob/152abcf087f13628bb31c224edd1c73db49cdacc/docs/ai-context.md)                     | [ai-context.md](ai-context.md)                          |
| `audit-remediation.md`              | [Read](https://github.com/AlienX420710/alienx-smarthome/blob/152abcf087f13628bb31c224edd1c73db49cdacc/docs/audit-remediation.md)              | This register; detailed history remains in the snapshot |
| `beta-closeout.md`                  | [Read](https://github.com/AlienX420710/alienx-smarthome/blob/152abcf087f13628bb31c224edd1c73db49cdacc/docs/beta-closeout.md)                  | This register; detailed history remains in the snapshot |
| `cassi-commit-inventory.md`         | [Read](https://github.com/AlienX420710/alienx-smarthome/blob/152abcf087f13628bb31c224edd1c73db49cdacc/docs/cassi-commit-inventory.md)         | This register; detailed history remains in the snapshot |
| `chatgpt-communications.md`         | [Read](https://github.com/AlienX420710/alienx-smarthome/blob/152abcf087f13628bb31c224edd1c73db49cdacc/docs/chatgpt-communications.md)         | [Coordination](../AGENTS.md#cross-project-coordination) |
| `closeout-2026-09-29.md`            | [Read](https://github.com/AlienX420710/alienx-smarthome/blob/152abcf087f13628bb31c224edd1c73db49cdacc/docs/closeout-2026-09-29.md)            | This register; detailed history remains in the snapshot |
| `device-validation.md`              | [Read](https://github.com/AlienX420710/alienx-smarthome/blob/152abcf087f13628bb31c224edd1c73db49cdacc/docs/device-validation.md)              | [Operations](release-runbook.md)                        |
| `directory-parity-review.md`        | [Read](https://github.com/AlienX420710/alienx-smarthome/blob/152abcf087f13628bb31c224edd1c73db49cdacc/docs/directory-parity-review.md)        | This register; detailed history remains in the snapshot |
| `email-health.md`                   | [Read](https://github.com/AlienX420710/alienx-smarthome/blob/152abcf087f13628bb31c224edd1c73db49cdacc/docs/email-health.md)                   | [Operations](release-runbook.md)                        |
| `frontend-pattern-notes.md`         | [Read](https://github.com/AlienX420710/alienx-smarthome/blob/152abcf087f13628bb31c224edd1c73db49cdacc/docs/frontend-pattern-notes.md)         | [Contract](ai-context.md)                               |
| `frontend-runtime-audit.md`         | [Read](https://github.com/AlienX420710/alienx-smarthome/blob/152abcf087f13628bb31c224edd1c73db49cdacc/docs/frontend-runtime-audit.md)         | [Contract](ai-context.md)                               |
| `inquiry-security-contract.md`      | [Read](https://github.com/AlienX420710/alienx-smarthome/blob/152abcf087f13628bb31c224edd1c73db49cdacc/docs/inquiry-security-contract.md)      | [Contract](ai-context.md)                               |
| `media-audit.md`                    | [Read](https://github.com/AlienX420710/alienx-smarthome/blob/152abcf087f13628bb31c224edd1c73db49cdacc/docs/media-audit.md)                    | [Contract](ai-context.md)                               |
| `project-state.md`                  | [Read](https://github.com/AlienX420710/alienx-smarthome/blob/152abcf087f13628bb31c224edd1c73db49cdacc/docs/project-state.md)                  | [project-state.md](project-state.md)                    |
| `release-runbook.md`                | [Read](https://github.com/AlienX420710/alienx-smarthome/blob/152abcf087f13628bb31c224edd1c73db49cdacc/docs/release-runbook.md)                | [release-runbook.md](release-runbook.md)                |
| `security-audit.md`                 | [Read](https://github.com/AlienX420710/alienx-smarthome/blob/152abcf087f13628bb31c224edd1c73db49cdacc/docs/security-audit.md)                 | This register; detailed history remains in the snapshot |
| `security-closeout-2026-09-20.md`   | [Read](https://github.com/AlienX420710/alienx-smarthome/blob/152abcf087f13628bb31c224edd1c73db49cdacc/docs/security-closeout-2026-09-20.md)   | This register; detailed history remains in the snapshot |
| `security-comparison-2026-09-26.md` | [Read](https://github.com/AlienX420710/alienx-smarthome/blob/152abcf087f13628bb31c224edd1c73db49cdacc/docs/security-comparison-2026-09-26.md) | This register; detailed history remains in the snapshot |
| `shared-brain.md`                   | [Read](https://github.com/AlienX420710/alienx-smarthome/blob/152abcf087f13628bb31c224edd1c73db49cdacc/docs/shared-brain.md)                   | [Coordination](../AGENTS.md#cross-project-coordination) |
| `shared-lessons.md`                 | [Read](https://github.com/AlienX420710/alienx-smarthome/blob/152abcf087f13628bb31c224edd1c73db49cdacc/docs/shared-lessons.md)                 | [Coordination](../AGENTS.md#cross-project-coordination) |

Generated commit inventories are optional research output, not current status or
manual certification. Comparison scripts remain available; use a fresh mirror
and their documented arguments, inspect applicable current changes, and record
only adoption decisions here. Generated ledgers are now gitignored.
