output "server_id" {
  value = aws_instance.server.id
}

output "server_ip" {
  value = aws_eip.server.public_ip
}

# The base domain until a real one is bought: landing at <base>, Super Admin
# at console.<base>, each cabinet at <subdomain>.<base>.
output "base_domain" {
  value = "${replace(aws_eip.server.public_ip, ".", "-")}.sslip.io"
}

output "deploy_role_arn" {
  value = aws_iam_role.deploy.arn
}
