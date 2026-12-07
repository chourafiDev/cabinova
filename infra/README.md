# Infrastructure (AWS, Terraform)

One EC2 server (t3.small, Stockholm) running the whole app in Docker, a fixed
IP, no SSH (Session Manager only), and a role GitHub Actions uses to release.
Same pattern as skool, in Cabinova's own AWS account (192951341551).

## Once

1. Sign in: `aws login` (region `eu-north-1`).
2. Create the state bucket (by hand, once):

   ```bash
   aws s3api create-bucket --bucket cabinova-tfstate-192951341551 --region eu-north-1 \
     --create-bucket-configuration LocationConstraint=eu-north-1
   aws s3api put-bucket-versioning --bucket cabinova-tfstate-192951341551 \
     --versioning-configuration Status=Enabled
   aws s3api put-public-access-block --bucket cabinova-tfstate-192951341551 \
     --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
   ```

3. `terraform init && terraform plan`, then `terraform apply`.
4. Note the outputs: `server_id`, `server_ip`, `base_domain` (the sslip.io
   address until there's a domain) and `deploy_role_arn`.

If the account already has a GitHub OIDC provider (an account holds a single
one), add `-var create_github_oidc_provider=false` to reuse it.

## Cost

Paid from the Free plan credits, about $22/month: t3.small (~$16), the fixed
IP (~$3.6), the 30 GB disk (~$2.6). Stopping the instance in the EC2 console
leaves only the disk and IP (~$6/month).
