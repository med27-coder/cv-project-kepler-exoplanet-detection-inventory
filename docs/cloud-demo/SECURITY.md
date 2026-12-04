# Security: the Kepler Star Map class demo on AWS

How the demo is protected, layer by layer, what was checked and how, and what is knowingly left open. The design
idea is **defence in depth**: every inbound path is checked by at least three independent controls, so one
mistake in one layer does not open the system.

![Security boundaries and data classification](boundaries.png)

## 1. What is being protected

The project's own sensitivity matrix ([ACCOUNTS_AND_ACCESS.md, section 12](../plans/ACCOUNTS_AND_ACCESS.md))
sorts every piece of data into five levels:

| Level | Examples | Rule |
|---|---|---|
| Public | the star map, the knowledge base, the site's files, the public anon key | anyone may read it |
| Low | explorer name, finds, settings | only the player (row-level security); the name may be shown later |
| Medium | predictions, the Captain's Log, sign-in times, the edge's access logs | only the player; access logs kept 14 days |
| High | email, password hash, verification, reset and refresh tokens | never in our own tables, logs or exports |
| Secret | database password, JWT secret, service-role key, TLS private key, DuckDNS token, SSH key, backups | the owner only; never on the page, in git, chat or logs |

The page in the browser only ever receives the **public** anon key. The service-role key (which bypasses row-level
security) never leaves the owner's `.secrets/` folder: it is not on either server.

## 2. The boundaries and what enforces them

| Boundary | Controls |
|---|---|
| **B1** internet to edge | HTTPS only (TLS 1.2 and 1.3, HSTS); port 80 only redirects and answers Let's Encrypt. Security group and network ACL allow only 80 and 443 (and SSH from one address). nginx allowlist: the 12 account paths the page calls; every other `/auth/` or `/rest/` path is refused with 404 at the edge. Rate limits per visitor (30 a minute for sign-in and sign-up, 120 for saves). Headers: HSTS, `frame-ancestors 'none'`, `X-Frame-Options`, `nosniff`, `no-referrer`, a closed Permissions-Policy; the page's own Content Security Policy allows connections to its own host only. Hidden files are never served. Request size and time limits. |
| **B2** edge to backend | The backend has no public address and its subnet has no route from the internet. Its security group accepts port 8000 and SSH only from the edge's security group. The private network ACL accepts them only from the public subnet. `ufw` on the server repeats the rule. The gateway listens on the private address only, never on every interface (Docker would otherwise bypass `ufw`). |
| **B3** API to data | Every call carries a JWT signed with a secret only Auth and PostgREST hold; PostgREST rejects anything unsigned or expired. Postgres row-level security lets a player read and change only their own rows; the only writes are through checked functions (`save_progress` and friends) that refuse unknown ids, future dates, oversized and too-frequent saves. The API's schema listing is switched off. |
| **B4** owner to servers | SSH with keys only (passwords off, root login off, one allowed user, 3 tries), from a single `/32` address, to the edge only; the backend only through the edge (jump host). fail2ban bans repeated failures for an hour. Secrets live in `.secrets/` on the owner's laptop. |

## 3. The firewall rules

**Security groups** (stateful, per server):

| Group | Inbound | Outbound |
|---|---|---|
| edge | 443 and 80 from anyone; 22 from the admin `/32` | 443 and 80 to the internet (updates, Let's Encrypt, DuckDNS); 8000 and 22 to the backend group only |
| backend | 8000 and 22 from the edge group only | 443 and 80 through the NAT, **only while the NAT is on** (setup); nothing afterwards |
| default | nothing | nothing (emptied, so nothing lands in an open group by accident) |

**Network ACLs** (stateless, per subnet; return traffic on ports 1024 to 65535 must be allowed explicitly):

| Subnet | Inbound | Outbound |
|---|---|---|
| public | 443, 80 from anyone; 22 from the admin `/32`; all from the private subnet (on its way out through the NAT); answers on 1024-65535 | answers on 1024-65535; 443, 80 out; 22 to the private subnet |
| private | 8000 and 22 from the public subnet; answers on 1024-65535 | answers to the public subnet; 443, 80 out (through the NAT) |

**On each server** (`ufw`): deny everything inbound by default; the edge allows 80, 443 and SSH from the admin
address; the backend allows 22 and 8000 from the public subnet only.

## 4. Hardening

- **Servers:** Ubuntu 24.04 LTS, fully updated on first boot, automatic security updates on; encrypted disks;
  **IMDSv2 required with a hop limit of 1** (a container cannot reach the instance metadata service, the classic
  route to stolen cloud credentials); **no IAM role on either server** (nothing to steal even if one is
  compromised); key-only SSH; fail2ban (SSH, and nginx's rate-limit rejections on the edge).
- **Containers:** pinned image versions (the ones the project's tests run); Docker's `no-new-privileges`; log size
  limits; only five services (no admin dashboard, storage, realtime or functions).
- **Secrets:** generated on the owner's laptop (`demo_deploy.py secrets`: a random database password and JWT
  secret, and keys signed with it, expiring in 60 days), never printed, copied to the backend in a root-only file.
  None of Supabase's public demo keys are used. The DuckDNS token never passes through Terraform (whose state file
  is plain text); it goes to the edge over SSH into a root-only file and is fed to `curl` on stdin, so it never
  appears in a process list.
- **Accounts:** the existing account rules apply unchanged: email verification before the first sign-in, 12
  characters minimum, bcrypt hashes, one-hour access tokens, rotating refresh tokens, a verified-accounts cap and a
  limit on unverified sign-ups, the player's rights (download all data, delete the account, sign out everywhere).

## 5. How it was checked

| Check | Result |
|---|---|
| The project's database security tests (pgTAP), run against the **self-hosted** backend | 91 of 91 pass |
| Live checks against the rehearsal (`tests/test_cloud_demo.py`): HTTPS and headers, HTTP redirect, 9 paths outside the allowlist refused, account calls without a token refused, backend ports closed from outside, a whole account in a real browser (sign up, verify through the demo inbox, sync, download, delete) | 23 pass, 1 skipped (SSH, which the rehearsal does not have) |
| Disaster-recovery drill (`demo_deploy.py drill`, and a live test around it): an account with progress, backed up, every account erased, restored; every table compared by row count and a hash of its content; then the same explorer signs in with the same password and loads the same progress | pass; recovery in about a second at demo size |
| Audit trail (`demo_deploy.py audit`): Auth's own record of sign-ups, verifications, sign-ins, sign-outs and password resets, and the owner's actions | every step of the drill test appears in it; accounts shown as short hashes, never emails |
| Demo-day check (`demo_deploy.py preflight`): Terraform drift, DNS, HTTPS and certificate life, the accounts behind the edge, the admin API refused, the redirect | passes on the rehearsal |
| Static checks in CI: the allowlist equals the paths the page calls; no backend port published; SSH never open to the internet; the backend has no public IP; IMDSv2 and disk encryption on every server; generated keys are what they claim | 6 pass |
| `terraform validate` | valid |
| Trivy (independent infrastructure scanner), running state (NAT off) | **0 findings** |
| Trivy, setup state (NAT on) | 2 critical: the backend's outbound rules to the internet. Expected and temporary: they exist only during setup and disappear with the NAT |
| Trivy, reviewed exceptions | the edge's outbound 80/443 to the internet (Let's Encrypt, DuckDNS and Ubuntu's mirrors have no fixed addresses); CloudWatch logs without a customer key (they are always encrypted at rest with AWS's keys; a customer key adds cost and nothing a week-long demo needs) |

The rehearsal (`demo_deploy.py rehearse up`) runs the same containers and the same edge configuration on this
computer, with the private network marked internal (no route out at all), so every check above runs before
anything touches the cloud. On deploy day the same live checks run against the real site.

## 6. Known limits and accepted risks

Stated plainly, because a security design is only as honest as its list of what it does not do:

- **One availability zone and one of each server.** If the zone or a server fails, the demo is down until it is
  rebuilt. Accepted for a one-week demo.
- **No web application firewall or DDoS service** (AWS WAF, Shield Advanced). nginx's rate limits and AWS's
  standard network protection are the only defence against floods. Accepted; a production system would add WAF.
- **Emails go to a demo inbox, not to people.** Verification works end to end, but players must be told their
  links are in the demo inbox (the account dialog says "CLASS DEMO"). Real email needs a sending service and
  SPF/DKIM records.
- **Rate limits are per address.** A whole class behind one campus network shares an address; the limits were set
  generously (30 sign-ins a minute) for that reason. A determined attacker with many addresses is not stopped.
- **The refresh token is kept in the browser's storage** (with "remember me"), so a cross-site scripting bug could
  read it. The strict Content Security Policy (no inline scripts, connections to its own host only) is the
  mitigation; an HttpOnly cookie would need a different design. Recorded in the project's audit.
- **Auth's own API still distinguishes "wrong password" from "email not confirmed"** to someone calling it directly
  (the page shows the same words for both). Known and accepted in the project's audit.
- **The edge can reach the internet on 80 and 443**, so a compromised edge could send data out. Restricting it to
  fixed addresses is not possible for the services it needs.
- **SSH by IP address.** If the owner's address changes (a different network), SSH stops until `admin_cidr` is
  updated and applied. AWS Systems Manager Session Manager would remove port 22 entirely; it needs an IAM role and
  VPC endpoints, more than a week-long demo needs.
- **Flow logs are evidence, not alerts.** Nobody is paged; they are read afterwards.
- **Auth's own audit log keeps email addresses.** Supabase Auth writes each event's email into its table
  `auth.audit_log_entries`, and those rows stay after an account is deleted (deletion through DELETE MY ACCOUNT
  happens in our database function, so Auth does not log it either). It is Auth's table, not ours: it is never
  backed up or exported, and `audit` prints a hash instead of the address. For the demo it disappears with
  `terraform destroy`; a production system should clear a deleted account's entries (a change to the deletion
  function, for the owner to decide).
- **Backups and restores sign everyone out.** Sessions and refresh tokens are deliberately not backed up, so a
  restore ends every session; players sign in again with their unchanged passwords.

## 7. When the week ends

`demo_deploy.py backup` (if anything is worth keeping), then `terraform destroy`: every server, address, log and
rule is removed and charges stop. The DuckDNS name can be deleted on the DuckDNS page. The demo's keys expire on
their own 60 days after they were made.
