# Two firewall layers AWS enforces before a packet reaches a server (a third, ufw, runs on each server):
# - Security groups (stateful, per server): what may reach each machine, by port and by source group.
# - Network ACLs (stateless, per subnet): a coarse fence around each subnet; return traffic must be allowed
#   explicitly on the ephemeral ports (1024-65535).

# ---- security groups -------------------------------------------------------------------------------------------
resource "aws_security_group" "edge" {
  name        = "${var.project}-edge"
  description = "Edge: HTTPS and HTTP from anyone, SSH from the admin address only"
  vpc_id      = aws_vpc.main.id
  tags        = { Name = "${var.project}-edge-sg" }
}

resource "aws_security_group" "backend" {
  name        = "${var.project}-backend"
  description = "Backend: only the edge may reach it (gateway 8000 and SSH)"
  vpc_id      = aws_vpc.main.id
  tags        = { Name = "${var.project}-backend-sg" }
}

resource "aws_vpc_security_group_ingress_rule" "edge_https" {
  security_group_id = aws_security_group.edge.id
  description       = "HTTPS from anyone"
  ip_protocol       = "tcp"
  from_port         = 443
  to_port           = 443
  cidr_ipv4         = "0.0.0.0/0"
}

resource "aws_vpc_security_group_ingress_rule" "edge_http" {
  security_group_id = aws_security_group.edge.id
  description       = "HTTP from anyone: Let's Encrypt's challenge and a redirect to HTTPS, nothing else"
  ip_protocol       = "tcp"
  from_port         = 80
  to_port           = 80
  cidr_ipv4         = "0.0.0.0/0"
}

resource "aws_vpc_security_group_ingress_rule" "edge_ssh" {
  security_group_id = aws_security_group.edge.id
  description       = "SSH from the admin address only"
  ip_protocol       = "tcp"
  from_port         = 22
  to_port           = 22
  cidr_ipv4         = var.admin_cidr
}

# reviewed: the edge must reach Let's Encrypt, DuckDNS and Ubuntu mirrors, which have no
# fixed addresses; inbound is what matters here, and the security doc (docs/cloud-demo/SECURITY.md) explains it.
# trivy:ignore:AWS-0104
resource "aws_vpc_security_group_egress_rule" "edge_out_https" {
  security_group_id = aws_security_group.edge.id
  description       = "Updates, Let's Encrypt, DuckDNS"
  ip_protocol       = "tcp"
  from_port         = 443
  to_port           = 443
  cidr_ipv4         = "0.0.0.0/0"
}

# reviewed: the edge must reach Let's Encrypt, DuckDNS and Ubuntu mirrors, which have no
# fixed addresses; inbound is what matters here, and the security doc (docs/cloud-demo/SECURITY.md) explains it.
# trivy:ignore:AWS-0104
resource "aws_vpc_security_group_egress_rule" "edge_out_http" {
  security_group_id = aws_security_group.edge.id
  description       = "Ubuntu package mirrors"
  ip_protocol       = "tcp"
  from_port         = 80
  to_port           = 80
  cidr_ipv4         = "0.0.0.0/0"
}

resource "aws_vpc_security_group_egress_rule" "edge_to_gateway" {
  security_group_id            = aws_security_group.edge.id
  description                  = "To the backend's gateway"
  ip_protocol                  = "tcp"
  from_port                    = 8000
  to_port                      = 8000
  referenced_security_group_id = aws_security_group.backend.id
}

resource "aws_vpc_security_group_egress_rule" "edge_to_backend_ssh" {
  security_group_id            = aws_security_group.edge.id
  description                  = "SSH jump to the backend"
  ip_protocol                  = "tcp"
  from_port                    = 22
  to_port                      = 22
  referenced_security_group_id = aws_security_group.backend.id
}

resource "aws_vpc_security_group_ingress_rule" "backend_gateway" {
  security_group_id            = aws_security_group.backend.id
  description                  = "The gateway, from the edge only"
  ip_protocol                  = "tcp"
  from_port                    = 8000
  to_port                      = 8000
  referenced_security_group_id = aws_security_group.edge.id
}

resource "aws_vpc_security_group_ingress_rule" "backend_ssh" {
  security_group_id            = aws_security_group.backend.id
  description                  = "SSH, from the edge (the jump host) only"
  ip_protocol                  = "tcp"
  from_port                    = 22
  to_port                      = 22
  referenced_security_group_id = aws_security_group.edge.id
}

resource "aws_vpc_security_group_egress_rule" "backend_out_https" {
  count             = var.nat_enabled ? 1 : 0 # gone with the NAT: no rule out at all
  security_group_id = aws_security_group.backend.id
  description       = "Updates and container images, through the NAT gateway (none once it is off)"
  ip_protocol       = "tcp"
  from_port         = 443
  to_port           = 443
  cidr_ipv4         = "0.0.0.0/0"
}

resource "aws_vpc_security_group_egress_rule" "backend_out_http" {
  count             = var.nat_enabled ? 1 : 0 # gone with the NAT: no rule out at all
  security_group_id = aws_security_group.backend.id
  description       = "Ubuntu package mirrors, through the NAT gateway"
  ip_protocol       = "tcp"
  from_port         = 80
  to_port           = 80
  cidr_ipv4         = "0.0.0.0/0"
}

# ---- network ACLs ---------------------------------------------------------------------------------------------
resource "aws_network_acl" "public" {
  vpc_id     = aws_vpc.main.id
  subnet_ids = [aws_subnet.public.id]
  tags       = { Name = "${var.project}-public-nacl" }

  ingress { # visitors
    rule_no    = 100
    protocol   = "tcp"
    action     = "allow"
    cidr_block = "0.0.0.0/0"
    from_port  = 443
    to_port    = 443
  }
  ingress {
    rule_no    = 110
    protocol   = "tcp"
    action     = "allow"
    cidr_block = "0.0.0.0/0"
    from_port  = 80
    to_port    = 80
  }
  ingress { # the admin
    rule_no    = 120
    protocol   = "tcp"
    action     = "allow"
    cidr_block = var.admin_cidr
    from_port  = 22
    to_port    = 22
  }
  ingress { # the private subnet's traffic on its way out through the NAT gateway, and its answers to the edge
    rule_no    = 130
    protocol   = "tcp"
    action     = "allow"
    cidr_block = var.private_subnet_cidr
    from_port  = 0
    to_port    = 65535
  }
  ingress { # answers to connections the edge and the NAT started (ephemeral ports)
    rule_no    = 140
    protocol   = "tcp"
    action     = "allow"
    cidr_block = "0.0.0.0/0"
    from_port  = 1024
    to_port    = 65535
  }

  egress { # answers to visitors, and the NAT's answers back to the private subnet
    rule_no    = 100
    protocol   = "tcp"
    action     = "allow"
    cidr_block = "0.0.0.0/0"
    from_port  = 1024
    to_port    = 65535
  }
  egress {
    rule_no    = 110
    protocol   = "tcp"
    action     = "allow"
    cidr_block = "0.0.0.0/0"
    from_port  = 443
    to_port    = 443
  }
  egress {
    rule_no    = 120
    protocol   = "tcp"
    action     = "allow"
    cidr_block = "0.0.0.0/0"
    from_port  = 80
    to_port    = 80
  }
  egress { # SSH jump into the private subnet
    rule_no    = 130
    protocol   = "tcp"
    action     = "allow"
    cidr_block = var.private_subnet_cidr
    from_port  = 22
    to_port    = 22
  }
}

resource "aws_network_acl" "private" {
  vpc_id     = aws_vpc.main.id
  subnet_ids = [aws_subnet.private.id]
  tags       = { Name = "${var.project}-private-nacl" }

  ingress { # the gateway, from the public subnet only
    rule_no    = 100
    protocol   = "tcp"
    action     = "allow"
    cidr_block = var.public_subnet_cidr
    from_port  = 8000
    to_port    = 8000
  }
  ingress { # SSH from the jump host's subnet only
    rule_no    = 110
    protocol   = "tcp"
    action     = "allow"
    cidr_block = var.public_subnet_cidr
    from_port  = 22
    to_port    = 22
  }
  ingress { # answers to the backend's own outgoing connections (through the NAT)
    rule_no    = 120
    protocol   = "tcp"
    action     = "allow"
    cidr_block = "0.0.0.0/0"
    from_port  = 1024
    to_port    = 65535
  }

  egress { # answers to the edge
    rule_no    = 100
    protocol   = "tcp"
    action     = "allow"
    cidr_block = var.public_subnet_cidr
    from_port  = 1024
    to_port    = 65535
  }
  egress {
    rule_no    = 110
    protocol   = "tcp"
    action     = "allow"
    cidr_block = "0.0.0.0/0"
    from_port  = 443
    to_port    = 443
  }
  egress {
    rule_no    = 120
    protocol   = "tcp"
    action     = "allow"
    cidr_block = "0.0.0.0/0"
    from_port  = 80
    to_port    = 80
  }
}
