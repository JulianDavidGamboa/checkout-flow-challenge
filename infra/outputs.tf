output "site_url" {
  description = "Public HTTPS URL (frontend, API under /api/v1, Swagger under /docs)."
  value       = "https://${aws_cloudfront_distribution.main.domain_name}"
}

output "web_bucket" {
  description = "Upload the frontend build here (aws s3 sync dist/ s3://...)."
  value       = aws_s3_bucket.web.bucket
}

output "distribution_id" {
  description = "Invalidate this after a frontend deploy."
  value       = aws_cloudfront_distribution.main.id
}

output "ecr_repository" {
  description = "Push the backend image here."
  value       = aws_ecr_repository.api.repository_url
}

output "api_instance_id" {
  description = "Target of the SSM Run Command that executes /opt/checkout/release.sh."
  value       = aws_instance.api.id
}
