# For the security scan only (trivy config --tf-vars): the running week, after setup, with the NAT switched off.
admin_cidr          = "203.0.113.7/32"
ssh_public_key_path = "scan-only.pub"
budget_email        = "scan@example.com"
nat_enabled         = false
