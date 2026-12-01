# Cloud Foundations: from the local accounts prototype to a deployable cloud setup

Charter agreed 30 November 2026 (the advisor's framing, adjusted to what is already built). This plan is
**not** "add a login": login is one small part. It takes the local prototype on this branch (`cloud-prototype`,
local only) to something that can be deployed, without giving up guest play, local saves or privacy.

Read first: `ACCOUNTS_AND_ACCESS.md` (all of it, including the sensitivity matrix, section 12, and the overnight
decisions, section 13), `supabase/migrations/`, `supabase/tests/`, `web/src/49j-cloud.js` and `docs/legal/`.

## What already exists (local)

Guest mode is the default; the public world data and the private player data are kept apart; every player can see
and change only their own rows (row-level security in the database); email verification, password reset, sign-out
and SIGN OUT EVERYWHERE; merging local progress into an account; DOWNLOAD MY DATA and DELETE MY ACCOUNT; the Terms
and Privacy Notice version accepted is recorded; pgTAP and end-to-end tests cover all of it.

## Rules that never change

1. **Guest mode is first-class.** Every feature (exploring, predicting, achievements, the night sky) works with no
   account. Accounts only add sync, backup, cross-device play and recovery.
2. **The browser save is the main copy; the cloud is a backup and sync.** Offline play never loses a find.
3. **Public and private never mix.** Observatory data (systems, worlds, knowledge, journals, the models' notes) is
   public and shared. Player data (profile, achievements, Captain's Log, favourite world, motto, night sky,
   prediction history) is private. They live in separate schemas with separate permissions, and player data is
   never joined into a public view.
4. **Supabase Auth handles passwords, tokens and sessions.** It stores only password hashes, in its private `auth`
   schema, with expiring verification and reset tokens. We never build our own password storage.
5. **The server checks everything a client sends:** known ids only, sane dates (none in the future), size and rate
   limits, own rows only. The game runs in the browser, so the server cannot watch play; it can refuse what is
   impossible. Prediction outcomes come only from NASA's rulings, decided on the server, never by the client.
6. **No secret in git, logs or the page.** Only the public anon key and the project URL ship to the browser.
   Service keys live in the host's secret settings or `.secrets/`. Passwords, tokens and keys are never logged.

## Data classes (detail: ACCOUNTS_AND_ACCESS.md section 12)

| Class | Examples | Rule |
|---|---|---|
| Public | worlds, research and knowledge data | anyone may read |
| Private | achievements, profile, Captain's Log, night sky | the player only |
| Sensitive | email, password hashes, tokens | Supabase Auth only; the email only in the player's own download |
| Restricted | service keys, admin keys | never in git, logs or the browser |

## Build, in layers (each tested before the next)

| Id | What | Done when |
|---|---|---|
| CF-001 | **Deployment kit** (DONE locally 30 Nov 2026: runbook `CLOUD_DEPLOY.md`; CF-001b `cloud_config.py --project` and the page accepting one project, tested): `docs/plans/CLOUD_DEPLOY.md`, a runbook: create the project in the chosen region; `supabase link` and `supabase db push`; the email sender (SMTP) and its templates; allowed redirect URLs, session lengths and password rules; a production `web/cloud.js` with only the public values; backups and point-in-time restore; how to roll back | someone can follow it from nothing to a working staging project |
| CF-002 | **Pre-launch security gate** (DONE locally 30 Nov 2026: `scripts/accounts/security_gate.py`, 16 checks pass on the local prototype; `--cloud` lists the dashboard checks by hand; one signed-in player reading another is covered by pgTAP): a script that checks the live project: row-level security on every table; with only the public key, no other player's data can be read and no table written directly; email confirmation on; redirect URLs locked to our site; no service key anywhere in `web/` | it refuses to pass on any failure |
| CF-003 | **Landing page** (DONE locally 30 Nov 2026: GUEST / SIGN IN / CREATE ACCOUNT at the top right open the real account dialog, or say accounts are not open yet; the old preview forms and the untrue "no email" lines removed; browser and e2e tests): KEPLER, [START EXPLORING] and [SIGN IN]; GUEST / SIGN IN / CREATE ACCOUNT in the top right; signing in never required; within the strict content security policy | browser test |
| CF-004 | **Sign-up flow** (DONE locally 30 Nov 2026: after verifying, MERGE, KEEP SEPARATE (signs out, nothing sent; the old NOT NOW let the 2-minute sync upload anyway) or USE MY ACCOUNT'S (this browser's progress downloaded as a file first); e2e): explorer name, email, password; check your email; verify; then "Local progress found: merge or keep separate?" | end-to-end test |
| CF-005 | **Prediction records on the server** (DONE locally 30 Nov 2026: `predictions` (private, the server's own time, the first call stands, none after a ruling) and `rulings` (public, written only by `manage.py rulings` from the map's export); `my_prediction_record()`; DOWNLOAD MY DATA includes the calls; pgTAP 80, e2e), scored only from NASA's rulings | pgTAP and end-to-end tests |
| CF-006a | **Local staging in Docker** (DONE 1 Dec 2026): `scripts/accounts/staging_local.py up` starts Supabase's containers and the page in nginx (`docker/staging/`: 127.0.0.1 only, read-only, security headers) at http://127.0.0.1:8080/?cloud&landing; the account tests pass against it (`KEPLER_SITE=http://127.0.0.1:8080`) | the user has tried it |
| CF-006 | **Staging first**: a staging project, then production only after the gate passes and the legal decisions are made | the user's go |
| CF-007 | **The last step: a full copy saved to the user's Downloads.** Once this version (the accounts and cloud data system) is complete and approved, copy every file of the project (all branches' work, with its git history) into a dated folder in the user's Downloads folder. The keys and passwords (`.secrets/`, with `star_gazer.key`) are required to use it, so they are saved as a **separate** dated download beside it (the user's decision, 30 November 2026), never inside the project copy; the user then moves them to the password manager and an offline copy | the copy opens, its tests pass with the secrets folder put back, and the user has checked both |

**Overnight 30 November 2026:** CF-001 to CF-005 done locally on this branch (never pushed); CF-006 and CF-007 need the user. Questions found on the way are in ACCOUNTS_AND_ACCESS.md section 13 (8 and 9).

Later: sign-in with Google, GitHub or Microsoft (OAuth).

## Gates

pgTAP and end-to-end tests pass, the security gate (CF-002) passes, the leak scan is clean. Ask the user about the
hosting region, the email sender, the legal decisions (ACCOUNTS_AND_ACCESS section 13) and anything that costs
money. `cloud-prototype` stays local until the user says otherwise.
