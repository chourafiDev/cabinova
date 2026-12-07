variable "region" {
  description = "The Free plan only allows Stockholm."
  type        = string
  default     = "eu-north-1"
}

variable "environment" {
  type    = string
  default = "staging"
}

variable "instance_type" {
  description = "2 GB RAM (plus swap) for the 5 apps; Free-plan eligible (paid from the credits). t3.medium (4 GB) for real traffic."
  type        = string
  default     = "t3.small"
}

variable "disk_size_gb" {
  type    = number
  default = 30
}

variable "github_owner" {
  type    = string
  default = "chourafiDev"
}

variable "github_repo" {
  type    = string
  default = "cabinova"
}

variable "github_branch" {
  description = "Only this branch may release to the server."
  type        = string
  default     = "master"
}

variable "create_github_oidc_provider" {
  description = "An AWS account holds one GitHub OIDC provider: true creates it (Cabinova's own account), false reuses one that exists."
  type        = bool
  default     = true
}
