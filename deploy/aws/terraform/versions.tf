# The one-week cloud demo of the Kepler Star Map on AWS (docs/cloud-demo/). Everything the demo runs on is in
# these files: `terraform apply` builds it, `terraform destroy` removes every piece of it (and stops all charges).
terraform {
  required_version = ">= 1.6"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

provider "aws" {
  region = var.region
  default_tags {
    tags = {
      Project   = var.project
      ManagedBy = "terraform"
      Purpose   = "one-week class demo; destroy after"
    }
  }
}
