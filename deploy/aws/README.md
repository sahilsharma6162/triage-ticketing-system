# Private AWS demo plan

This template is unprovisioned. Creating a stack incurs EC2, EBS, network and potentially other AWS costs. No automated deployment is enabled. Review the template and cost estimate before use.

The template targets an existing VPC and private subnet with outbound connectivity and DNS. Supply a regional Ubuntu 24.04 amd64 AMI parameter if the default is unavailable. The operator needs permission to create a role and instance profile. The host accepts no inbound connections. Use an authorized AWS Systems Manager session and wait for cloud-init to complete. The instance is sized for the core demo. Full local inference needs separate capacity planning.

1. Transfer a reviewed source archive from the feature branch to the instance, excluding personal data, model weights and secrets. Verify the commit before executing it.
2. From a private directory on the host, generate the local environment as described in the main README. Run Docker Compose with sudo. Use a new database volume and synthetic examples.
3. Forward the API over Session Manager from the operator workstation with the AWS CLI and Session Manager plugin.

```sh
aws ssm start-session --target "$INSTANCE_ID" --document-name AWS-StartPortForwardingSession --parameters '{"portNumber":["3000"],"localPortNumber":["3000"]}'
```

4. Open http://127.0.0.1:3000 and test a customer submission. Keep metrics, Grafana and database ports private.
5. Export required data before removing the stack. The root volume and its database are deleted with the instance. Confirm resource deletion and review billing.

This single-host demo lacks managed backups, high availability and a public TLS endpoint. Use a managed database, external secret storage, TLS and a reviewed retention policy before admitting real support tickets.
