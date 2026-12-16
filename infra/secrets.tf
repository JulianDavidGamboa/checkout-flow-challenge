# SSM Parameter Store (standard tier) is free; Secrets Manager costs per secret.
locals {
  secrets = {
    database_password        = random_password.db.result
    payment_private_key      = var.payment_private_key
    payment_integrity_secret = var.payment_integrity_secret
    payment_events_secret    = var.payment_events_secret
  }
}

resource "aws_ssm_parameter" "secret" {
  for_each = local.secrets

  name  = "/${var.name}/${each.key}"
  type  = "SecureString"
  value = each.value
}

resource "aws_ssm_parameter" "config" {
  for_each = {
    database_host      = aws_db_instance.main.address
    payment_api_url    = var.payment_api_url
    payment_public_key = var.payment_public_key
    cors_origin        = "https://${aws_cloudfront_distribution.main.domain_name}"
  }

  name  = "/${var.name}/${each.key}"
  type  = "String"
  value = each.value
}
