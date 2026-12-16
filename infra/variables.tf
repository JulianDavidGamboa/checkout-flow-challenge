variable "name" {
  description = "Prefix for every resource name."
  type        = string
  default     = "checkout"
}

variable "region" {
  description = "AWS region for the backend, database and bucket."
  type        = string
  default     = "us-east-1"
}

variable "instance_type" {
  description = "Backend host size. t3.micro is free-tier eligible in most regions."
  type        = string
  default     = "t3.micro"
}

variable "db_instance_class" {
  description = "RDS size. db.t3.micro is free-tier eligible."
  type        = string
  default     = "db.t3.micro"
}

variable "payment_api_url" {
  description = "Payment provider sandbox API base URL."
  type        = string
}

variable "payment_public_key" {
  description = "Payment provider sandbox public key (also baked into the frontend build)."
  type        = string
}

variable "payment_private_key" {
  description = "Payment provider sandbox private key."
  type        = string
  sensitive   = true
}

variable "payment_integrity_secret" {
  description = "Payment provider integrity secret."
  type        = string
  sensitive   = true
}

variable "payment_events_secret" {
  description = "Payment provider events (webhook) secret."
  type        = string
  sensitive   = true
}
