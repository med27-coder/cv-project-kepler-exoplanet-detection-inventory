# Two servers, Ubuntu 24.04 LTS on ARM (Graviton). Both: encrypted disks, IMDSv2 only with a hop limit of 1 (so a
# container can never reach the instance metadata service), no IAM role at all (a server here holds no AWS
# permissions to steal), key-only SSH. Their first boot (cloud-init/) hardens them before anything is deployed.
data "aws_ami" "ubuntu" {
  most_recent = true
  owners      = ["099720109477"] # Canonical
  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-arm64-server-*"]
  }
  filter {
    name   = "architecture"
    values = ["arm64"]
  }
}

resource "aws_key_pair" "admin" {
  key_name   = "${var.project}-admin"
  public_key = file(pathexpand(var.ssh_public_key_path))
}

resource "aws_instance" "edge" {
  ami                         = data.aws_ami.ubuntu.id
  instance_type               = var.edge_instance_type
  subnet_id                   = aws_subnet.public.id
  private_ip                  = var.edge_private_ip
  vpc_security_group_ids      = [aws_security_group.edge.id]
  key_name                    = aws_key_pair.admin.key_name
  associate_public_ip_address = false # its address is the Elastic IP below
  user_data = templatefile("${path.module}/cloud-init/edge.yaml.tftpl", {
    admin_cidr          = var.admin_cidr
    private_subnet_cidr = var.private_subnet_cidr
  })
  user_data_replace_on_change = true
  metadata_options {
    http_tokens                 = "required"
    http_put_response_hop_limit = 1
    http_endpoint               = "enabled"
  }
  root_block_device {
    volume_type = "gp3"
    volume_size = 12
    encrypted   = true
  }
  tags = { Name = "${var.project}-edge", Tier = "public" }
}

resource "aws_eip" "edge" {
  domain   = "vpc"
  instance = aws_instance.edge.id
  tags     = { Name = "${var.project}-edge-eip" }
}

resource "aws_instance" "backend" {
  ami                         = data.aws_ami.ubuntu.id
  instance_type               = var.backend_instance_type
  subnet_id                   = aws_subnet.private.id
  private_ip                  = var.backend_private_ip
  vpc_security_group_ids      = [aws_security_group.backend.id]
  key_name                    = aws_key_pair.admin.key_name
  associate_public_ip_address = false
  user_data = templatefile("${path.module}/cloud-init/backend.yaml.tftpl", {
    public_subnet_cidr = var.public_subnet_cidr
  })
  user_data_replace_on_change = true
  metadata_options {
    http_tokens                 = "required"
    http_put_response_hop_limit = 1
    http_endpoint               = "enabled"
  }
  root_block_device {
    volume_type = "gp3"
    volume_size = 20
    encrypted   = true
  }
  tags = { Name = "${var.project}-backend", Tier = "private" }
  # its first boot installs Docker, so the way out (NAT) must exist first
  depends_on = [aws_nat_gateway.nat, aws_route_table_association.private]
}
