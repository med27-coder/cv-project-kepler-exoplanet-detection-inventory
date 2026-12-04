# The cloud demo (AWS, one week)

The Kepler Star Map with player accounts, deployed for a one-week class demo: a VPC with a public and a private
subnet, firewalls at three layers, a self-hosted Supabase backend that has no public address, and a DuckDNS name.

| Read | For |
|---|---|
| [network.png](network.png), [boundaries.png](boundaries.png) | the network diagram, and the security boundaries coloured by data level |
| [ARCHITECTURE.md](ARCHITECTURE.md) | what runs where, a request followed end to end, why this design, cost |
| [SECURITY.md](SECURITY.md) | data levels, boundaries, firewall rules, hardening, evidence, accepted risks |
| [DEPLOY_GUIDE.md](DEPLOY_GUIDE.md) | from nothing to live and back to nothing, step by step |
| [RESEARCH_CONTRIBUTION.md](RESEARCH_CONTRIBUTION.md) | what Star Gazer adds to NASA's work, with the numbers |
| [WHY_STAR_GAZER_EXISTS.md](WHY_STAR_GAZER_EXISTS.md) | the short academic case for the project |
| [PROCESS_REPORT.md](PROCESS_REPORT.md) | how it was built: what worked, what held it back, the workarounds |

Code: `deploy/aws/` (Terraform, the backend, the edge, the rehearsal), `scripts/accounts/demo_deploy.py`,
`tests/test_cloud_demo.py`, `scripts/tools/make_cloud_diagrams.py`.
