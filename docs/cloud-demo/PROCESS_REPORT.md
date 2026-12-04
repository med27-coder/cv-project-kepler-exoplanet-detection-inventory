# Process report: building the cloud demo (4 December 2026)

How the AWS class demo was built in one working day: the order of work, what worked first time, what held it back,
and the workarounds. It was written for the owner and is honest about the gaps.

## Starting point and decisions

The brief: a one-week cloud deployment, free or close to it, showing a VPC with stronger-than-default security, a
firewall, a network diagram and a DuckDNS name. It also needed the case for what Star Gazer adds to research. Before
leaving for the day, the owner made four decisions:

| Question | Decision | Consequence |
|---|---|---|
| Which cloud | AWS free plan | Terraform with the AWS provider; ARM (Graviton) servers, the cheapest |
| Where the database lives | inside our own VPC | Supabase is self-hosted in a private subnet, not the hosted Supabase service |
| Sign-up emails | a demo inbox (Mailpit) | no email provider and no DNS mail records; testers read their links in the inbox |
| Who may sign up | anyone, with limits | the existing caps and rate limits, plus rate limits at the edge |

The instructions also said: do not push or merge, keep everything on `cloud-prototype`, and work in this order:
Terraform, network diagram, security documentation, deployment guide, research document.

## The process, step by step

1. **Tools.** Installed Terraform 1.17.2, AWS CLI 2.43.2 and Trivy 0.77.0 with `winget`. Docker Desktop was
   already installed, though not where expected (see below).
2. **The backend, as a subset of Supabase.** Only five services are needed: Postgres, Auth (GoTrue), PostgREST,
   Mailpit, and an nginx gateway in front of them. Supabase's dashboard, storage, realtime and functions were
   left out, so there is less to attack and less memory to pay for. Images are pinned to the versions the project's
   tests already use.
3. **The migrations on a self-hosted database.** The project's 13 migrations were written for the Supabase CLI.
   A small script (`apply_migrations.sh`) applies them in order inside transactions and records each one, as the
   CLI would.
4. **The edge.** An nginx configuration with TLS, security headers, rate limits and an allowlist of exactly the 12
   account calls the page makes.
5. **A rehearsal on this PC.** The same containers and edge, in Docker, with the private network marked
   `internal` (it has no route out, as when the NAT is off) and a self-signed certificate.
6. **Tests.** The project's 91 database security tests (pgTAP) were run against the self-hosted backend. Then came
   `tests/test_cloud_demo.py`: static checks that run in CI, and live checks (headers, refused paths, closed ports,
   and a whole account flow in a real browser) that run against the rehearsal now and against the real site on
   deploy day.
7. **Terraform.** VPC, two subnets, internet gateway, a NAT gateway that can be switched off, security groups,
   network ACLs, flow logs, a budget alarm and two hardened servers (cloud-init). That came to 35 resources.
   `terraform validate` passed. Trivy reported 0 findings in the running state.
8. **Deploy script** (`demo_deploy.py`): secrets, render, rehearse, deploy, backup and tunnel, tested in an SSH lab
   on this PC (see below).
9. **Diagrams**, drawn by a script so they can be redrawn: the network, and the security boundaries coloured by
   data level.
10. **Documents:** architecture, security, deployment guide, research contribution, "Why Star Gazer exists" and
    this report.

## What worked first time

- **The project's existing security design carried over unchanged.** The row-level security, the checked write
  functions, the caps and the player's rights all live in the database migrations, so moving the database into a
  private subnet changed nothing about them. All 91 pgTAP tests passed on the first run against the self-hosted
  backend.
- **All 13 migrations applied cleanly** to a stock Supabase Postgres image, once Auth had created its tables.
- **The page needed almost no change.** Its cloud code already had modes, so one new mode ("demo", for
  `*.duckdns.org` addresses) and one notice were enough.
- **The browser account test.** Sign-up, verification through the Mailpit inbox, sync, download and delete passed
  in a real browser against the rehearsal, through the same edge configuration the cloud will use.
- **`terraform validate`** passed on the first full run. The AWS provider's 6.x resources matched the plan.
- **Docker networks as a stand-in for the VPC.** An `internal` network behaves like a private subnet with the NAT
  off, so the "backend cannot reach the internet" claim could be tested locally.

## What held it back

- **No AWS account or DuckDNS token yet.** Nothing could be deployed for real today: those accounts are the
  owner's to create, and no credentials should pass through a chat. Everything was therefore built to be proven
  locally first: the rehearsal, the SSH lab and the static scans. **The real deployment has not happened yet**;
  section 1 of the deployment guide is the owner's part.
- **No SSH target.** The deploy script talks to servers over SSH through a jump host, and nothing in the rehearsal
  has SSH. An SSH lab of two containers had to be built to test it (below), and that lab found four bugs.
- **Network trouble on this PC.** The background jobs that watched the earlier `campsite-landing` CI run failed on
  TLS timeouts, so that CI result is still unconfirmed.
- **Windows versus Linux, again and again** (line endings, text-mode pipes, key permissions, OpenSSH variants).
  Most of the bugs below came from that gap.

## Struggles and workarounds

| Problem | What happened | Workaround or fix |
|---|---|---|
| Docker Desktop "not installed" | not in Program Files | found at `%LOCALAPPDATA%\Programs\DockerDesktop` and started from there |
| Docker bypasses the firewall | a published Docker port opens past `ufw`, a known Docker trap | the gateway binds to the private IP only (`GATEWAY_BIND`); Mailpit binds to 127.0.0.1 |
| Readiness check followed a redirect | the rehearsal's wait-for-ready followed the HTTP 301 into the self-signed HTTPS and failed | a no-redirect opener for the plain-HTTP check |
| Turning off certificate checks | the security plugin flagged `CERT_NONE` in the tests | removed; the tests pin the rehearsal's own CA instead, so they check what a browser would |
| Trivy ignored the exceptions | the `trivy:ignore` marker must sit on the line directly above the resource | moved, with the reason in comments above it |
| Backend's internet rules flagged as critical | needed only while the NAT exists during setup | tied to `nat_enabled`: 0 findings once it is off, 2 expected ones during setup, documented |
| Shell scripts broken on Linux | Windows checkouts add carriage returns | `.gitattributes` forces Unix line endings in `deploy/` and on `*.sh` |
| DuckDNS token 15 bytes instead of 14 | found in the SSH lab: Python's text-mode pipe on Windows added a `\r` | secrets are sent as bytes |
| `ssh -J` lost the key | the jump option did not pass `-i` to the first hop | one helper builds an explicit ProxyCommand with the key |
| Deploy could hang | if SSH failed early, `tar` blocked writing into a closed pipe | close our copy of the pipe, add a 60 s timeout and a 15 s SSH connect timeout; a bad key now fails in 0.5 s |
| Key paths with spaces | would break the ProxyCommand | `check_key` refuses them with a clear message |
| Windows OpenSSH and key permissions | Windows' own `ssh` refuses a key others can read | tested both Git's ssh and Windows OpenSSH with `tar.exe` (the lab key needed `icacls`); the guide's key in your user folder is already private |
| Diagram layout | labels overlapped, the legend overflowed, one card contradicted another ("logged nowhere" next to access logs) | redrawn with halos behind text and corrected wording; regenerated by a script |
| Lint and types | ruff (RUF100, FURB167, ISC004) and one mypy annotation | fixed; ruff and mypy clean |
| A local key printed | an environment dump printed the local Supabase CLI's demo key (a public, documented demo value, local only) | noted; the cloud never uses those keys, and its own are generated fresh and never printed |
| A token in Terraform state | Terraform state is plain text | the DuckDNS token never goes through Terraform; it goes over SSH into a root-only file |

The first SSH lab run also hung once for a reason that was never pinned down. The timeouts added afterwards mean the
script now fails quickly and clearly instead of hanging.

## How it was verified

| Check | Result |
|---|---|
| pgTAP on the self-hosted backend | 91 / 91 |
| Live checks against the rehearsal | 23 pass, 1 skipped (SSH, which the rehearsal does not have) |
| Static checks (also in CI) | 6 pass |
| `terraform validate` | valid |
| Trivy, running state / setup state | 0 / 2 (expected, documented) |
| SSH lab: deploy copy through a jump host, bad key, tunnel | pass; 5 MB through the jump host; bad key fails in 0.5 s |

**Not verified yet:** anything on AWS itself. That covers whether cloud-init completes on the real Ubuntu image,
whether Let's Encrypt issues the certificate, whether DuckDNS updates, and the live checks against the real host.
The deployment guide runs those live checks on deploy day, and rehearsing first should catch the rest.

## Cost

About $7 for the week with the NAT gateway switched off after setup, or about $14 if it stays on. Most of the charge
is the NAT gateway's hourly fee and the public IPv4 address, since free-plan credits do not cover everything. A
budget alarm emails the owner at 50% of $15. `terraform destroy` at the end removes everything.

## What the owner needs to do

1. Create the AWS account (free plan, MFA) and the DuckDNS subdomain, and put the token in `.secrets\duckdns.token`.
2. Follow [DEPLOY_GUIDE.md](DEPLOY_GUIDE.md), sections 1 to 6 (about 45 minutes).
3. Review the branch. Nothing has been pushed: the commits are local on `cloud-prototype`.

## Later the same day: operations and demo-day readiness

After a review of the deployment risks, four commands were added to `demo_deploy.py`, each working on the rehearsal
(`--rehearsal`) or on AWS:

- **`drill`**: the disaster-recovery drill. It backs up, erases every account, restores, and compares every table
  by row count and a hash of its content with the state before. A live test wraps it: it creates a real account
  through the edge, saves progress, runs the drill, then signs in again with the same password and reads the same
  progress back. It passed on its first run, in about a second.
- **`restore`**: loads a backup, after saving the current state first.
- **`audit`**: Auth's own record of sign-ups, verifications, sign-ins, sign-outs and password resets, plus the
  owner's actions. Accounts appear as short hashes, never as emails.
- **`preflight`**: the demo-day check, covering Terraform drift, DNS, HTTPS, certificate life, the door and the wall.

Found on the way:

- The first backup command had never run against the rehearsal, and its dump would not have loaded into a fresh
  database. It included Auth's own migrations table and the catalog, which a fresh database rebuilds. Fixed, and
  proven by the drill.
- Auth's audit log keeps each event's email address, and those entries outlive a deleted account. This is now listed
  as a known limit in SECURITY.md. Changing it is a decision for the owner.
- Auth records no client address behind the edge, because it reads a different header from the one the edge sets.
  `audit` therefore does not show addresses.
- The pre-commit hook failed once with a Windows process error (WinError 31). The retry passed, and the hook was
  never skipped.

The deployment guide gained a class checklist, a teardown checklist and a risks and fallbacks table. The fallbacks
include two MFA devices, a hosts-file override if DuckDNS fails (the certificate stays valid) and the Let's Encrypt
weekly limit, with the local rehearsal as Plan C.
