# Infrastructure (Terraform, AWS)

One CloudFront distribution is the only public entry point and serves everything over HTTPS.

```
browser ──HTTPS──> CloudFront ──/*──────────> S3 (private, origin access control): the SPA
                       │
                       └──/api/*, /docs*──> EC2 t3.micro (Docker, port 80) ──TLS verified──> RDS Postgres (private)
```

Because the SPA and the API share one origin there is no cross-origin traffic to configure, and the
CSP `connect-src` only needs `'self'` plus the payment provider.

## What it creates

| File                 | Resources                                                                                                           |
| -------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `frontend.tf`        | Private S3 bucket, CloudFront (HTTP/2+3, HTTP redirected to HTTPS), response-headers policy (HSTS, CSP, frame, ...) |
| `backend-host.tf`    | EC2 (Amazon Linux 2023, IMDSv2 only, no SSH, encrypted gp3), instance role (SSM + ECR read)                         |
| `user-data.sh.tftpl` | Installs Docker, fetches the RDS CA bundle, writes `/opt/checkout/release.sh`                                       |
| `database.tf`        | RDS Postgres 16, encrypted, not public, `rds.force_ssl=1`, one backup day                                           |
| `network.tf`         | Security groups: API admits only CloudFront's managed prefix list; DB admits only the API group                     |
| `secrets.tf`         | SSM Parameter Store (SecureString for secrets, free tier). DB password is generated, never typed                    |
| `registry.tf`        | ECR repository (scan on push, keeps the last 5 images)                                                              |

## Cost

Designed for the AWS free tier: `t3.micro`, `db.t3.micro` with 20 GB, ECR under 500 MB, SSM standard
parameters, CloudFront and S3 within the free allowance. No NAT gateway and no load balancer. After the first
12 months the instance, database and public IPv4 address are billed (roughly USD 25 to 30 a month), so run
`terraform destroy` when the evaluation is over.

## Decisions and trade-offs

- **Default VPC instead of private subnets.** A private-subnet design needs a NAT gateway (about USD 32 a month)
  just so the instance can pull images. The database is still unreachable from the internet: it is not publicly
  accessible and its security group only admits the API's group.
- **CloudFront to EC2 is plain HTTP.** CloudFront does not validate certificates for an `ec2-*.amazonaws.com`
  origin, and an ALB with a certificate would add a monthly cost. The security group admits only CloudFront edge
  servers, but any CloudFront distribution can reach the origin. Production would add an ALB with ACM or a secret
  origin header checked by the API. The API holds no secret that a caller could not already reach through the
  public distribution.
- **Default CloudFront certificate.** It keeps TLS 1.0 as the minimum protocol; TLS 1.2 or later needs a custom
  domain and an ACM certificate, which a demo without a domain does not have.
- **Single instance, no auto scaling, single-AZ database.** Appropriate for a demo; the README of the project
  documents the production changes.
- **Local Terraform state** (git-ignored). A team would use an S3 backend with locking.

## Deploy

Prerequisites: an AWS account, credentials in your shell (`aws configure` or SSO) and Terraform 1.6+.

```bash
cd infra
cp terraform.tfvars.example terraform.tfvars   # fill in the sandbox keys; the file is git-ignored
terraform init
terraform apply
```

Then publish the two artifacts (the CI workflow does exactly this):

```bash
# Backend: build, push, and run the release script on the instance through SSM (no SSH)
REPO=$(terraform output -raw ecr_repository)
aws ecr get-login-password | docker login --username AWS --password-stdin "${REPO%%/*}"
docker build -t "$REPO:latest" ../backend && docker push "$REPO:latest"
aws ssm send-command --instance-ids "$(terraform output -raw api_instance_id)" \
  --document-name AWS-RunShellScript --parameters 'commands=["/opt/checkout/release.sh"]'

# Frontend: the API is same-origin, so the build points at /api/v1
SITE=$(terraform output -raw site_url)
(cd ../frontend && VITE_API_URL=/api/v1 VITE_PAYMENT_API_URL=<provider url> VITE_PAYMENT_PUBLIC_KEY=<public key> npm run build)
aws s3 sync ../frontend/dist "s3://$(terraform output -raw web_bucket)" --delete
aws cloudfront create-invalidation --distribution-id "$(terraform output -raw distribution_id)" --paths '/*'
echo "$SITE"
```

The instance boots before its SSM parameters exist (they depend on the CloudFront domain, which depends on the instance), so its first automatic release is skipped on purpose; the SSM command above is the first real release.

`release.sh` runs `prisma migrate deploy` and the idempotent seed against RDS (TLS on), then restarts the
container with `DATABASE_SSL=verify` and the RDS CA bundle. Secrets are read from SSM at run time and never
written to disk.

## Continuous deployment

`.github/workflows/deploy.yml` runs after CI succeeds on `main` and performs the same two steps as above.
It authenticates with OpenID Connect: `deploy-role.tf` creates a role that only workflows on this repository's
`main` branch can assume, with permissions limited to this stack's ECR repository, the release command on the
instance, the bucket and the distribution. No AWS keys are stored in GitHub.

**Immutable subjects.** New repositories issue OIDC tokens whose subject carries numeric ids
(`repo:owner@ownerId/name@repoId:ref:refs/heads/main`) instead of names. If the deploy fails with
`Not authorized to perform sts:AssumeRoleWithWebIdentity`, read the prefix GitHub uses and put it in your
git-ignored `terraform.tfvars`, then `terraform apply` again:

```bash
gh api repos/<owner>/<name>/actions/oidc/customization/sub -q .sub_claim_prefix
# github_subject_prefix = "<the value it prints>"
```

Leave `github_subject_prefix` empty for repositories that still use name-based subjects.

After the first `terraform apply`, add these repository variables (Settings, Secrets and variables, Actions,
Variables). None of them is a secret, so they are variables, not secrets:

| Variable                                | Value                              |
| --------------------------------------- | ---------------------------------- |
| `AWS_DEPLOY_ROLE_ARN`                   | `terraform output deploy_role_arn` |
| `AWS_REGION`                            | the region you applied to          |
| `ECR_REPOSITORY`                        | `terraform output ecr_repository`  |
| `API_INSTANCE_ID`                       | `terraform output api_instance_id` |
| `WEB_BUCKET`                            | `terraform output web_bucket`      |
| `DISTRIBUTION_ID`                       | `terraform output distribution_id` |
| `SITE_URL`                              | `terraform output site_url`        |
| `PAYMENT_API_URL`, `PAYMENT_PUBLIC_KEY` | the sandbox URL and public key     |

Until `AWS_DEPLOY_ROLE_ARN` exists the deploy workflow is skipped, so CI stays green on a fresh fork.

## Validate without an AWS account

```bash
docker run --rm --entrypoint sh -v "$PWD:/w" -w /w hashicorp/terraform:1.9 \
  -c 'terraform fmt -check -recursive && terraform init -backend=false && terraform validate'
```
