# Deploy guide: the class demo, from nothing to live and back to nothing

For the owner, on the Windows PC this project lives on. About 45 minutes the first time, most of it waiting.
Commands run in PowerShell from the project folder. Steps marked **[you]** need your accounts or decisions;
everything else is scripted. Nothing secret is ever typed into a chat, a commit or a command line.

## 0. Rehearse first (already done once; repeat after any change)

```powershell
.venv\Scripts\python scripts\accounts\demo_deploy.py rehearse up     # the whole demo in Docker, on this PC
.venv\Scripts\python scripts\accounts\demo_deploy.py rehearse test   # 24 live checks, a real browser and a recovery drill
.venv\Scripts\python scripts\accounts\demo_deploy.py preflight --rehearsal   # the demo-day check, on the rehearsal
.venv\Scripts\python scripts\accounts\demo_deploy.py rehearse down   # stop it and erase its database
```

The operations commands (`backup`, `restore`, `drill`, `audit`) take `--rehearsal` to work on this PC, or `--edge
EDGE_IP --key $HOME\.ssh\kepler_demo` to work on AWS.

## 1. Accounts [you]

1. **AWS**: sign up at aws.amazon.com and choose the **free plan**. Turn on MFA for the root user right away
   (IAM, Security credentials). Then, in IAM, create a user `kepler-deployer` with `AdministratorAccess` for this
   week only, and create an **access key** for it (use case: CLI). Run `aws configure`, paste the key and secret
   there (they are stored in your user folder, `~\.aws\`, never in the project), region `us-east-1`. Check:
   `aws sts get-caller-identity`.
2. **DuckDNS**: sign in at duckdns.org (GitHub works), add a subdomain (for example `keplerstarmap`). Copy the
   **token** shown at the top of the page into a new file `.secrets\duckdns.token` with Notepad (one line, then
   save). Never paste it anywhere else.
3. **SSH key** for the servers (press Enter twice for no passphrase, or set one):
   `ssh-keygen -t ed25519 -f $HOME\.ssh\kepler_demo`
4. **Your address**: open https://checkip.amazonaws.com and note the number.

## 2. Settings [you]

Copy `deploy\aws\terraform\terraform.tfvars.example` to `deploy\aws\terraform\terraform.tfvars` (git-ignored) and
fill in:

```hcl
admin_cidr          = "YOUR.ADDRESS.FROM.STEP.4/32"
ssh_public_key_path = "~/.ssh/kepler_demo.pub"
budget_email        = "you@example.com"
```

Make the demo's secrets once (skip if `.secrets\demo\secrets.json` exists):
`.venv\Scripts\python scripts\accounts\demo_deploy.py secrets`

## 3. Build the network and the servers

```powershell
cd deploy\aws\terraform
terraform init
terraform plan -out demo.tfplan      # read it: about 35 resources to add, nothing to change or destroy
terraform apply demo.tfplan
terraform output                     # note edge_public_ip and backend_private_ip
cd ..\..\..
```

The servers configure themselves on first boot (updates, Docker, firewalls). Give them 5 minutes, then check:
`ssh -i $HOME\.ssh\kepler_demo ubuntu@EDGE_IP "cloud-init status --wait"` should end with `status: done`.

## 4. Deploy the game

```powershell
.venv\Scripts\python scripts\accounts\demo_deploy.py deploy --host keplerstarmap.duckdns.org `
    --edge EDGE_IP --backend 10.20.2.10 --key $HOME\.ssh\kepler_demo --email you@example.com
```

It points DuckDNS at the edge and waits until the name resolves, starts the backend's containers and applies the
13 database migrations, copies the site, gets the Let's Encrypt certificate and switches nginx to HTTPS. Then open
`https://keplerstarmap.duckdns.org`.

## 5. Check it, live

In one window, open the demo inbox through the tunnel (leave it running):
`.venv\Scripts\python scripts\accounts\demo_deploy.py tunnel --edge EDGE_IP --backend 10.20.2.10 --key $HOME\.ssh\kepler_demo`

In another:

```powershell
$env:KEPLER_DEMO_HOST = "keplerstarmap.duckdns.org"
$env:KEPLER_DEMO_MAILPIT = "http://127.0.0.1:8025"
.venv\Scripts\python -m pytest -q tests\test_cloud_demo.py
```

All live checks should pass (the browser test signs up, verifies, syncs, downloads and deletes its own test account;
the recovery drill test runs on the rehearsal only, since it erases the database). Then prove recovery on the real
servers once, **before anyone else has an account**, and look at the audit trail it leaves:

```powershell
.venv\Scripts\python scripts\accounts\demo_deploy.py drill --edge EDGE_IP --key $HOME\.ssh\kepler_demo --yes
.venv\Scripts\python scripts\accounts\demo_deploy.py audit --edge EDGE_IP --key $HOME\.ssh\kepler_demo
```

The drill needs one account to protect: sign up once yourself first. It backs up, erases every account, restores
from the backup and compares every table's rows and a hash of their content with the state before: `4/4 PASS` and
the time the recovery took are the evidence.

## 6. Close the way out

Once the checks pass, add `nat_enabled = false` to `terraform.tfvars` and run `terraform apply` again (in
`deploy\aws\terraform`). The NAT gateway and the backend's outbound rules are removed: the backend now has no route
to the internet at all, and the hourly NAT charge stops. Re-enable it only to update the backend.

## 7. During the week

| Task | How |
|---|---|
| Read the sign-up emails (testers' verification links) | the `tunnel` command, then http://127.0.0.1:8025 |
| Back up the accounts | `demo_deploy.py backup --edge EDGE_IP --key $HOME\.ssh\kepler_demo` (to `.secrets\db-backups\`; it holds password hashes, so it stays there) |
| Restore a backup | `demo_deploy.py restore .secrets\db-backups\FILE.sql --edge EDGE_IP --key ... --yes` (saves the current state first; everyone signs in again) |
| See who signed up, verified, signed in, reset a password | `demo_deploy.py audit --edge EDGE_IP --key ... [--hours 48]` (accounts appear as short hashes, never emails) |
| Check everything still works | `demo_deploy.py preflight --host keplerstarmap.duckdns.org --edge EDGE_IP` |
| Watch the firewall at work | `aws logs tail /kepler-demo/vpc-flow-logs --since 10m` (REJECT lines are blocked connections) |
| Your address changed (SSH stops working) | update `admin_cidr` in `terraform.tfvars`, `terraform apply` |
| Spending | AWS Billing console; the budget emails you at 50% |

## 8. Showing it in class

**The day before:** run `preflight` (below), make a short screen recording of the whole demo (Plan C), and check
the fallbacks in section 10 once.

**An hour before:**

```powershell
.venv\Scripts\python scripts\accounts\demo_deploy.py preflight --host keplerstarmap.duckdns.org --edge EDGE_IP
```

It checks that AWS still matches the Terraform code (no drift from a change made by hand), that the name points at
the edge, that the site answers over HTTPS with at least a week left on its certificate and HSTS on, that the
accounts behind the edge answer, that Auth's admin API is refused, and that HTTP redirects to HTTPS. Then open the
tunnel (section 5) so the demo inbox is ready.

**The checklist** (in this order; about 15 minutes):

| Part | Show | Where |
|---|---|---|
| The idea | Why Star Gazer exists, in two minutes | [WHY_STAR_GAZER_EXISTS.md](WHY_STAR_GAZER_EXISTS.md) |
| The design | the network diagram, then the security boundaries by data level | `network.png`, `boundaries.png` |
| The VPC | its two subnets; their route tables (the private one has no internet gateway route) | AWS console, VPC |
| The firewalls | the security groups (the backend's only source is the edge's group), the network ACLs | AWS console, VPC |
| The wall | `curl.exe -i https://keplerstarmap.duckdns.org/auth/v1/admin/users` gives 404; `Test-NetConnection EDGE_IP -Port 8000` fails | PowerShell |
| The evidence | flow logs with REJECT lines: `aws logs tail /kepler-demo/vpc-flow-logs --since 10m` | PowerShell |
| The game | the camp landing, guest exploration, the Night Sky | the site |
| An account | sign up, open the demo inbox, click the link, sign in, an achievement syncs | the site and http://127.0.0.1:8025 |
| The trail | the sign-up and sign-in just made, as an audit trail without emails | `demo_deploy.py audit ...` |
| Resilience | the recovery drill's `4/4 PASS` from setup (or run it now if no one else has an account yet) | `demo_deploy.py drill ...` |
| The research | the dated predictions, the similar worlds and significance, the scientific audit | [RESEARCH_CONTRIBUTION.md](RESEARCH_CONTRIBUTION.md) |
| The code | `firewall.tf`, and the scan: `trivy config --tf-vars deploy/aws/terraform/scan-running.tfvars deploy/aws` (0 findings) | the editor |

Email in this demo goes to the demo inbox, on AWS exactly as in the rehearsal: nobody receives a real message.
Testers in class need to be told their verification link is in the inbox you are showing (the account dialog says
CLASS DEMO).

## 9. When the week ends: the teardown checklist

```powershell
.venv\Scripts\python scripts\accounts\demo_deploy.py backup --edge EDGE_IP --key $HOME\.ssh\kepler_demo
cd deploy\aws\terraform; terraform destroy; cd ..\..\..
```

- [ ] backup taken (only if anything is worth keeping)
- [ ] `terraform destroy` ended with "Destroy complete", about 35 resources destroyed
- [ ] AWS console, EC2: no instances, no Elastic IPs; VPC: no NAT gateways (the two hourly charges)
- [ ] IAM: the `kepler-deployer` access key deleted (or the user)
- [ ] DuckDNS: the subdomain deleted
- [ ] the next day, Billing: nothing running, charges stopped
- [ ] optional: `demo_deploy.py secrets --rotate`, so the demo's keys are never reused (they expire 60 days after they
      were made anyway)

## 10. Risks and fallbacks

| Risk | What happens | Prevention | Fallback on the day |
|---|---|---|---|
| Locked out of AWS (lost MFA phone, password) | the console is gone; the site keeps running | register **two MFA devices** for the root user (AWS allows several: phone app and a security key or a second phone); keep the root email's inbox reachable | the site and everything shown from the command line still work: the IAM user's access key does not need the console |
| Free-plan credits run out, or a billing problem | AWS can stop the resources | the budget alarm at 50% of $15; the NAT off after setup (section 6) | Plan C |
| DuckDNS down or the token lost | the name stops resolving or stops following the edge | the token is in `.secrets\duckdns.token`; the edge's Elastic IP never changes during the week, so the name rarely needs updating | **Plan B**: on the demo laptop, open Notepad as administrator and add `EDGE_IP keplerstarmap.duckdns.org` to `C:\Windows\System32\drivers\etc\hosts`; the name then reaches the edge without DNS and the certificate is still valid |
| DNS not yet updated after a redeploy | the name points at an old address | `deploy` waits until the name resolves to the edge; `preflight` checks it | Plan B |
| Opening the site by IP or by AWS's own DNS name | the certificate does not match that name: a browser warning | always use the DuckDNS name | Plan B, never the IP |
| Let's Encrypt limit | 5 certificates per name per week: destroying and rebuilding the edge many times in one week runs out | rebuild with `terraform apply`, not destroy and apply; `deploy` reuses the existing certificate on the same edge | wait, or use another DuckDNS subdomain |
| A change made by hand in the console | Terraform no longer describes what runs | change things only in the code | `preflight` reports the drift; `terraform plan` shows it; `terraform apply` puts it back |
| The NAT left on | about $7 more for the week | section 6 right after the checks | `terraform apply` with `nat_enabled = false` |
| The class network blocks something, or the cloud fails mid-demo | no live site | the day-before preflight | **Plan C**: `demo_deploy.py rehearse up` on the laptop (the same containers and configuration, in Docker, behind a self-signed certificate: the browser warns once) plus the recording |
| Your address changes (different network on demo day) | SSH (tunnel, audit, drill) refuses you; the site is unaffected | run the tunnel and audit at home first | update `admin_cidr`, `terraform apply` (about a minute) |

## If something goes wrong

| Symptom | Cause and fix |
|---|---|
| `deploy` stops at "does not point at ... yet" | DuckDNS has not updated: check the token file and the DuckDNS page, run `deploy` again |
| certbot fails | port 80 must reach the edge: check the security group and that the name resolves to the edge's IP |
| SSH times out | your address changed: section 7 |
| `cloud-init status` says error | `ssh ... "sudo tail -50 /var/log/cloud-init-output.log"` |
| the site loads but sign-in says "The server said no (502)" | the backend is down: `ssh -i KEY -J ubuntu@EDGE_IP ubuntu@10.20.2.10 "cd /opt/kepler/backend && sudo docker compose ps"` |
| the backend cannot pull images after step 6 | the NAT is off by design: set `nat_enabled = true`, apply, deploy, then switch it off again |
