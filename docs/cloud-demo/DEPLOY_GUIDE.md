# Deploy guide: the class demo, from nothing to live and back to nothing

For the owner, on the Windows PC this project lives on. About 45 minutes the first time, most of it waiting.
Commands run in PowerShell from the project folder. Steps marked **[you]** need your accounts or decisions;
everything else is scripted. Nothing secret is ever typed into a chat, a commit or a command line.

## 0. Rehearse first (already done once; repeat after any change)

```powershell
.venv\Scripts\python scripts\accounts\demo_deploy.py rehearse up     # the whole demo in Docker, on this PC
.venv\Scripts\python scripts\accounts\demo_deploy.py rehearse test   # 23 live checks, including a real browser
.venv\Scripts\python scripts\accounts\demo_deploy.py rehearse down   # stop it and erase its database
```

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

All live checks should pass (the browser test signs up, verifies, syncs, downloads and deletes its own test account).

## 6. Close the way out

Once the checks pass, add `nat_enabled = false` to `terraform.tfvars` and run `terraform apply` again (in
`deploy\aws\terraform`). The NAT gateway and the backend's outbound rules are removed: the backend now has no route
to the internet at all, and the hourly NAT charge stops. Re-enable it only to update the backend.

## 7. During the week

| Task | How |
|---|---|
| Read the sign-up emails (testers' verification links) | the `tunnel` command, then http://127.0.0.1:8025 |
| Back up the accounts | `demo_deploy.py backup --edge EDGE_IP --backend 10.20.2.10 --key $HOME\.ssh\kepler_demo` (to `.secrets\db-backups\`) |
| Watch the firewall at work | `aws logs tail /kepler-demo/vpc-flow-logs --since 10m` (REJECT lines are blocked connections) |
| Your address changed (SSH stops working) | update `admin_cidr` in `terraform.tfvars`, `terraform apply` |
| Spending | AWS Billing console; the budget emails you at 50% |

## 8. Showing it in class

1. The two diagrams (`docs/cloud-demo/network.png`, `boundaries.png`).
2. The AWS console: VPC, its two subnets, their route tables (the private one has no internet gateway route), the
   security groups (the backend's only source is the edge's group), the network ACLs, the flow logs.
3. The site live: sign up, open the demo inbox, click the link.
4. The edge refusing what is not on its list: `curl.exe -i https://keplerstarmap.duckdns.org/auth/v1/admin/users`
   gives 404, while the same path would reach Auth's admin API without the edge.
5. The backend unreachable from outside: `Test-NetConnection 10.20.2.10 -Port 8000` fails from your PC (private
   address), and `Test-NetConnection EDGE_IP -Port 8000` fails too (the security group).
6. The code: `deploy/aws/terraform/firewall.tf`, and the Trivy scan: `trivy config --tf-vars
   deploy/aws/terraform/scan-running.tfvars deploy/aws` (0 findings).

## 9. When the week ends

```powershell
.venv\Scripts\python scripts\accounts\demo_deploy.py backup --edge EDGE_IP --backend 10.20.2.10 --key $HOME\.ssh\kepler_demo
cd deploy\aws\terraform; terraform destroy; cd ..\..\..
```

Then: delete the `kepler-deployer` user's access key (or the user) in IAM, and the subdomain on DuckDNS. Check the
Billing console the next day: it should show nothing running.

## If something goes wrong

| Symptom | Cause and fix |
|---|---|
| `deploy` stops at "does not point at ... yet" | DuckDNS has not updated: check the token file and the DuckDNS page, run `deploy` again |
| certbot fails | port 80 must reach the edge: check the security group and that the name resolves to the edge's IP |
| SSH times out | your address changed: section 7 |
| `cloud-init status` says error | `ssh ... "sudo tail -50 /var/log/cloud-init-output.log"` |
| the site loads but sign-in says "The server said no (502)" | the backend is down: `ssh -i KEY -J ubuntu@EDGE_IP ubuntu@10.20.2.10 "cd /opt/kepler/backend && sudo docker compose ps"` |
| the backend cannot pull images after step 6 | the NAT is off by design: set `nat_enabled = true`, apply, deploy, then switch it off again |
