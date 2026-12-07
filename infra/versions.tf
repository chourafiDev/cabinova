terraform {
  required_version = ">= 1.10"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }

  # The state lives in S3 (created by hand once, see README.md), so it isn't
  # tied to a laptop.
  backend "s3" {
    bucket       = "cabinova-tfstate-192951341551"
    key          = "cabinova/staging.tfstate"
    region       = "eu-north-1"
    use_lockfile = true
    encrypt      = true
  }
}

provider "aws" {
  region = var.region

  default_tags {
    tags = {
      Project     = "cabinova"
      Environment = var.environment
      ManagedBy   = "terraform"
    }
  }
}
