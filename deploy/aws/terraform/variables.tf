variable "region" {
  description = "AWS region (one, close to the class)."
  type        = string
  default     = "us-east-1"
}

variable "project" {
  description = "Name prefix and tag for every resource."
  type        = string
  default     = "kepler-demo"
}

variable "admin_cidr" {
  description = "The ONE address allowed to SSH to the edge server, as a /32 (your public IP: https://checkip.amazonaws.com)."
  type        = string
  validation {
    condition     = can(cidrhost(var.admin_cidr, 0)) && endswith(var.admin_cidr, "/32") && var.admin_cidr != "0.0.0.0/32"
    error_message = "admin_cidr must be a single address such as 203.0.113.7/32, never the whole internet."
  }
}

variable "ssh_public_key_path" {
  description = "Path to the SSH public key the servers accept (the private key never leaves your computer)."
  type        = string
}

variable "budget_email" {
  description = "Where AWS sends the spending alarms."
  type        = string
}

variable "budget_limit_usd" {
  description = "Monthly spending limit the alarms measure against."
  type        = number
  default     = 15
}

variable "nat_enabled" {
  description = "The private subnet's way out to the internet (updates, container images). Switch off after setup: the backend then has no route out at all, and the NAT gateway's hourly charge stops."
  type        = bool
  default     = true
}

variable "vpc_cidr" {
  type    = string
  default = "10.20.0.0/16"
}

variable "public_subnet_cidr" {
  type    = string
  default = "10.20.1.0/24"
}

variable "private_subnet_cidr" {
  type    = string
  default = "10.20.2.0/24"
}

variable "edge_private_ip" {
  type    = string
  default = "10.20.1.10"
}

variable "backend_private_ip" {
  type    = string
  default = "10.20.2.10"
}

variable "edge_instance_type" {
  description = "The edge: nginx and the static site (ARM, Graviton)."
  type        = string
  default     = "t4g.micro"
}

variable "backend_instance_type" {
  description = "The backend: Postgres, Auth, PostgREST, Mailpit in Docker (ARM, Graviton; 2 GB is enough)."
  type        = string
  default     = "t4g.small"
}
