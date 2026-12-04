# Cloud architecture: the Kepler Star Map class demo on AWS

A one-week deployment of the Kepler Star Map with player accounts, built to show a real cloud network: a VPC of our
own, public and private subnets, layered firewalls, and infrastructure as code. Everything described here is in
[`deploy/aws/`](../../deploy/aws/) and is built or removed with one command.

![The network on AWS](network.png)

## What runs where

| Piece | Where | What it does |
|---|---|---|
| DuckDNS name (`NAME.duckdns.org`) | DuckDNS (free dynamic DNS) | points at the edge server's Elastic IP; the edge keeps it current |
| Internet gateway | the VPC's door | the only route between the VPC and the internet |
| Edge server (`t4g.micro`, `10.20.1.10` + Elastic IP) | public subnet | nginx: HTTPS with a Let's Encrypt certificate, the static site, and a reverse proxy that passes only the 12 account calls the page makes; the SSH jump host |
| NAT gateway | public subnet | lets the private subnet start connections out (updates, container images) and never lets the internet in; switched off after setup |
| Backend server (`t4g.small`, `10.20.2.10`, no public address) | private subnet | Docker: an internal gateway, Supabase Auth (accounts, email verification, tokens), PostgREST (the database functions), Postgres (with row-level security), Mailpit (the demo inbox) |
| VPC flow logs | CloudWatch Logs, 7 days | a record of every connection accepted or rejected in the VPC |
| Spending alarm | AWS Budgets | emails at 50% of the limit spent and when 100% is forecast |

Addresses: VPC `10.20.0.0/16`, public subnet `10.20.1.0/24`, private subnet `10.20.2.0/24`, one availability zone
in `us-east-1`. Both servers run Ubuntu 24.04 LTS on ARM (Graviton).

## A request, step by step

1. A visitor opens `https://NAME.duckdns.org`. DuckDNS answers with the edge's Elastic IP.
2. The packet enters through the internet gateway. The public subnet's network ACL allows ports 80 and 443; the
   edge's security group allows them too; `ufw` on the server agrees.
3. nginx answers with TLS 1.2 or 1.3 and serves the game's files. Port 80 only redirects to HTTPS (and answers Let's
   Encrypt's challenge).
4. When the player signs up or saves, the page calls, for example, `/rest/v1/rpc/save_progress`. nginx checks the
   path against its allowlist of 12 (6 for accounts, 6 database functions). Anything else under `/auth/` or `/rest/`
   gets a 404 at the edge and never reaches the private subnet. Each visitor is rate limited.
5. Allowed calls go to the backend's gateway on `10.20.2.10:8000`. The private subnet's network ACL accepts port 8000
   only from the public subnet; the backend's security group accepts it only from the edge's security group.
6. The gateway passes `/auth/v1/...` to Supabase Auth and `/rest/v1/rpc/...` to PostgREST. PostgREST checks the
   player's signed token (JWT), and Postgres's row-level security lets a player read and write only their own rows.
7. Sign-up and password-reset emails go from Auth to Mailpit, the demo inbox, which only the owner can open
   (through an SSH tunnel). No email leaves the VPC.

The owner reaches the servers by SSH: to the edge from one allowed address (a `/32`), and from the edge on to the
backend (the jump host). The backend has no public address, so there is no other way in.

## How this improves on a default VPC

AWS gives every account a default VPC that is built for convenience. This one is built for least privilege:

| Default VPC | This VPC |
|---|---|
| every subnet is public; new instances get a public IP | one public subnet for the one public server; the backend's subnet has no route from the internet and no public IPs |
| the default security group allows all traffic between its members, and all traffic out | the default group is emptied; each server has its own group, and rules point at groups (edge to backend) rather than address ranges |
| the default network ACL allows everything | custom network ACLs per subnet, as a second, stateless fence |
| no flow logs | flow logs on, accepted and rejected traffic, for evidence |
| instances commonly get an IAM role | neither server has any IAM role: a compromised server holds no AWS permissions |
| instance metadata reachable with IMDSv1 | IMDSv2 required, hop limit 1, so containers cannot reach it |
| outbound internet always on | the backend's way out (the NAT gateway) and its outbound rules exist only during setup |

## Why these choices

- **A VPC of our own, not a platform.** Hosting platforms (Vercel, Render, Netlify) are simpler, but they run on
  networks the customer never sees, so there would be no VPC, subnet or firewall rule to show. DuckDNS also only
  creates A records (no CNAME), which those platforms expect for a custom domain.
- **Supabase self-hosted in the private subnet**, rather than Supabase's hosted service: the database then sits
  inside the network we control and can be shown behind two boundaries. It is the same software (same image
  versions) the project's 91 database tests already run against.
- **Only what the game uses.** Supabase normally runs more than ten services; this runs five. No admin dashboard,
  file storage, realtime or edge functions are exposed, so there is less to attack.
- **The edge as the only entry**, so every inbound rule, certificate and rate limit lives in one place.
- **Infrastructure as code (Terraform).** The whole network is about 630 lines of Terraform (plus 176 of first-boot setup) anyone can read, review and scan; it
  can be rebuilt identically or destroyed completely, which matters for a one-week demo.
- **One availability zone.** A production system would use two for resilience; for a week, one keeps the cost and
  the diagram small. This is a stated trade-off, not an oversight.

## Cost for one week (approximate)

Prices for `us-east-1` from AWS's public price list as last known; check the current pricing pages before relying
on them. New AWS accounts on the free plan receive credits that cover this.

| Item | Rate | One week |
|---|---|---|
| Edge `t4g.micro` | about $0.0084 an hour | about $1.40 |
| Backend `t4g.small` | about $0.0168 an hour | about $2.80 |
| NAT gateway | about $0.045 an hour, plus data | about $7.60 if left on; under $1 if switched off after the first day |
| Public IPv4 addresses (edge, NAT) | about $0.005 an hour each | about $0.85 each |
| Disks (12 + 20 GB gp3) | about $0.08 per GB-month | about $0.60 |
| Flow logs | about $0.50 per GB ingested | cents |
| **Total** | | **about $7 with the NAT switched off after setup; about $14 if left on** |

`terraform destroy` removes everything and stops every charge.

## Files

| Path | What it is |
|---|---|
| `deploy/aws/terraform/` | the network, firewalls, servers, flow logs and budget (`network.tf`, `firewall.tf`, `compute.tf`, `monitoring.tf`) and each server's first boot (`cloud-init/`) |
| `deploy/aws/backend/` | the backend's containers (`compose.yml`), its gateway, the database's role setup, and the migration runner |
| `deploy/aws/edge/` | the edge's nginx configuration (template) |
| `deploy/aws/rehearsal/` | the same layout in Docker on one computer, used to test everything before the cloud |
| `scripts/accounts/demo_deploy.py` | secrets, configuration, the rehearsal, the deploy, backups, the inbox tunnel |
| `tests/test_cloud_demo.py` | the checks: static (in CI) and live (against the rehearsal or the real site) |
