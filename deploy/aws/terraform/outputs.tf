output "edge_public_ip" {
  description = "Point the DuckDNS name here (demo_deploy.py deploy does it with your token)."
  value       = aws_eip.edge.public_ip
}

output "backend_private_ip" {
  value = aws_instance.backend.private_ip
}

output "ssh_edge" {
  value = "ssh -i <your private key> ubuntu@${aws_eip.edge.public_ip}"
}

output "ssh_backend" {
  description = "Through the edge (the jump host): the backend has no public address."
  value       = "ssh -i <your private key> -J ubuntu@${aws_eip.edge.public_ip} ubuntu@${aws_instance.backend.private_ip}"
}

output "flow_logs" {
  value = aws_cloudwatch_log_group.flow.name
}

output "nat" {
  value = var.nat_enabled ? "on: the backend can reach the internet (outbound only)" : "off: the backend has no route out at all"
}
