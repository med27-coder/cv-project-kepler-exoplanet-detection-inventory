# Cloud deploy runbook (CF-001)

From nothing to a working **staging** project, then (after CF-002's gate and the user's go) production. Part of
`CLOUD_FOUNDATIONS.md`. Written 30 November 2026 against Supabase CLI 2.122.1; check Supabase's current docs for
anything priced or plan-dependent before relying on it. Nothing here has been run against a real cloud yet.

**Decisions this runbook needs from the user first** (ACCOUNTS_AND_ACCESS section 13): the region (EU or US), the
email sender, the plan (free or paid), and the legal texts' [DECISION] markers. Every step marked **[USER]** is done
by the user (accounts, payments, keys); every key value goes straight into `.secrets/` or a password manager, never
into chat, git or logs.

## 0. What exists locally and what must change before any cloud

| Piece | Today (local prototype) | For the cloud |
|---|---|---|
| Database | `supabase/migrations/` (9 files), pgTAP `supabase/tests/` (69) | pushed unchanged with `supabase db push` |
| Auth settings | `supabase/config.toml` `[auth]`: local `site_url`, 12-character passwords, email confirmation on, refresh-token rotation, 1-hour sessions | the same values set on the cloud project (section 3) |
| Page config | `web/cloud.local.js` (git-ignored), written by `scripts/accounts/cloud_config.py`, which **refuses** any non-local address | a new `web/cloud.js` with only the project URL and the public anon key (CF-001b below) |
| Page code | `49j-cloud.js` loads only `cloud.local.js` and only accepts `http://127.0.0.1` or `localhost` | accept exactly one configured `https://<ref>.supabase.co` (CF-001b) |
| Security policy | `web/index.html` `connect-src` allows only the local backend | add exactly the project's `https://<ref>.supabase.co` (CF-001b) |
| Emails | caught by Mailpit locally | a real sender (SMTP), our own templates |
| Backups | `scripts/accounts/manage.py backup` (local database) | a cloud equivalent into `.secrets/db-backups/` (section 5) |

**CF-001b, the code changes** (small, tested, on this branch): a `cloud_config.py --project <ref>` mode that writes
`web/cloud.js` (the public URL and anon key only; refuses a service key, which it can tell by its role); the page
accepts `cloud.js` with one `https://` address; the policy line gains that address; tests that a service key or any
other address is refused. The page keeps working with no config at all (guest play).

## 0b. Rehearse locally in Docker (CF-006a)

```powershell
.venv\Scripts\python scripts\accounts\staging_local.py up     # Supabase + the page in nginx, this computer only
$env:KEPLER_SITE = "http://127.0.0.1:8080"; .venv\Scripts\python -m pytest -q tests/test_cloud_prototype.py
.venv\Scripts\python scripts\accounts\security_gate.py
.venv\Scripts\python scripts\accounts\staging_local.py down
```

The same page, database and sign-in as the cloud will run, with emails caught by Mailpit. A real host adds HTTPS and the headers in `docker/staging/nginx.conf`.

## 1. Create the projects [USER]

1. Sign up at supabase.com with a strong password and two-factor sign-in on the Supabase account itself.
2. Create **two** projects: `kepler-staging` and later `kepler-production`, in the chosen region. Save each
   database password in the password manager (and nowhere else).
3. Note each project's **ref** (the id in its URL). The ref is not secret.

## 2. Push the database

```powershell
.venv\Scripts\python scripts\accounts\manage.py backup              # local safety copy first (habit)
npx supabase@2.122.1 login                                           # [USER] opens the browser
npx supabase@2.122.1 link --project-ref <staging-ref>                # asks for the database password
npx supabase@2.122.1 db push --dry-run                               # read the list: only our 9 migrations
npx supabase@2.122.1 db push
npx supabase@2.122.1 test db --linked                                # the pgTAP suite against staging
```

Never `db reset` a linked project: it erases every account.

## 3. Auth settings (dashboard: Authentication)

Match `supabase/config.toml`, changing only what is local:

| Setting | Value |
|---|---|
| Site URL | the live page, e.g. `https://med27-coder.github.io/cv-project-kepler-exoplanet-detection-inventory/` |
| Redirect URLs | exactly that address (and its `?cloud` form); never a wildcard, never localhost on production |
| Email confirmation | on |
| Minimum password length | 12 (also turn on the leaked-password check if the plan offers it) |
| Sessions | 1-hour access tokens, refresh-token rotation on |
| Secure password change | on in the cloud (asks to re-authenticate) |
| Sign-ups | on for staging testers; production waits for the user's go |
| Rate limits | keep Supabase's defaults or stricter; never looser than local |
| Providers | email only; OAuth later |

`npx supabase@2.122.1 config push` can send `config.toml`'s auth section instead of clicking; read its preview,
since it would also send the local `site_url` unless changed first.

## 4. Email sender [USER chooses]

Supabase's built-in sender is for testing only (a few emails an hour). Production needs a provider (for example
Resend, Postmark or Amazon SES) with a domain we control: set SPF and DKIM records for it, put the SMTP password in
the dashboard only, and use our own templates (plain words; the verify and reset links; no tracking pixels).

## 5. Backups and rollback

- **Our own backups (built, A-04):** `.venv\Scripts\python scripts\accounts\manage.py backup --linked` dumps the linked
  project's accounts and progress (the `public` and `auth` data, never sessions, tokens or logs) to
  `.secrets/db-backups/kepler-cloud-<ref>-<date>-<time>.sql`; the CLI asks for the database password (or reads
  `SUPABASE_DB_PASSWORD`). Run it before every `db push` and on a schedule. To restore into a cloud project: a fresh
  project, `db push` (the migrations), then load the file with `psql` using the project's connection string, with
  `session_replication_role = replica` as the file sets it. Rehearse this on staging before production.
- **Supabase's:** paid plans keep daily backups and offer point-in-time restore as an add-on; check the plan
  chosen. A free project pauses after a week without use: fine for staging, not for production.
- **Rolling back a migration:** never edit a pushed migration; write a new one that undoes it, test it locally,
  then push. Restoring a backup is the last resort, and signs everyone out.

## 6. Connect the page (staging first)

1. `.venv\Scripts\python scripts\accounts\cloud_config.py --project <staging-ref>` writes `web/cloud.js` (CF-001b).
2. Serve the page locally against staging; run the end-to-end tests pointed at staging with test emails only.
3. Run the security gate (CF-002): `.venv\Scripts\python scripts\accounts\security_gate.py --cloud`, then the dashboard checks it lists. Only when it passes, and the user says go, repeat 2 to 6 for production and
   publish `web/cloud.js` with the site.

## 7. Never

Service-role key or database password in `web/`, git, chat or logs; wildcard redirect URLs on production; a push
without a backup; real players on staging; production before CF-002 passes and the legal decisions are made.
