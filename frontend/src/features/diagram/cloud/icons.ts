const AWS = "/assets/icons/aws"
const GCP = "/assets/icons/google-cloud"
const GENERIC = "/assets/icons/generic"

export const GENERIC_ICONS = {
  resource: `${GENERIC}/resource.svg`,
  boundary: `${GENERIC}/boundary.svg`,
  group: `${GENERIC}/group.svg`,
  connector: `${GENERIC}/connector.svg`,
} as const

export const CLOUD_ICONS: Record<string, string | undefined> = {
  // AWS compute
  "aws.compute.ec2-instance": `${AWS}/compute/ec2-instance.svg`,
  "aws.compute.ecs": `${AWS}/compute/ecs.svg`,
  "aws.compute.eks": `${AWS}/compute/eks.svg`,
  "aws.compute.lambda": `${AWS}/compute/lambda.svg`,
  "aws.compute.batch": `${AWS}/compute/batch.svg`,
  "aws.compute.auto-scaling-group": `${AWS}/compute/auto-scaling-group.svg`,

  // AWS networking
  "aws.networking.vpc": `${AWS}/networking/vpc.svg`,
  "aws.networking.internet-gateway": `${AWS}/networking/internet-gateway.svg`,
  "aws.networking.nat-gateway": `${AWS}/networking/nat-gateway.svg`,
  "aws.networking.route-table": `${AWS}/networking/route-table.svg`,
  "aws.networking.transit-gateway": `${AWS}/networking/transit-gateway.svg`,
  "aws.networking.vpc-endpoint": `${AWS}/networking/vpc-endpoint.svg`,
  "aws.networking.vpn-gateway": `${AWS}/networking/vpn-gateway.svg`,
  "aws.networking.direct-connect": `${AWS}/networking/direct-connect.svg`,

  // AWS load balancing
  "aws.load-balancing.application-load-balancer": `${AWS}/load-balancing/application-load-balancer.svg`,
  "aws.load-balancing.network-load-balancer": `${AWS}/load-balancing/network-load-balancer.svg`,
  "aws.load-balancing.gateway-load-balancer": `${AWS}/load-balancing/gateway-load-balancer.svg`,
  "aws.load-balancing.classic-load-balancer": `${AWS}/load-balancing/classic-load-balancer.svg`,
  "aws.load-balancing.target-group": `${AWS}/load-balancing/target-group.svg`,

  // AWS storage
  "aws.storage.s3": `${AWS}/storage/s3.svg`,
  "aws.storage.ebs": `${AWS}/storage/ebs.svg`,
  "aws.storage.efs": `${AWS}/storage/efs.svg`,
  "aws.storage.fsx": `${AWS}/storage/fsx.svg`,

  // AWS databases
  "aws.databases.rds": `${AWS}/databases/rds.svg`,
  "aws.databases.aurora": `${AWS}/databases/aurora.svg`,
  "aws.databases.dynamodb": `${AWS}/databases/dynamodb.svg`,
  "aws.databases.elasticache": `${AWS}/databases/elasticache.svg`,
  "aws.databases.redshift": `${AWS}/databases/redshift.svg`,

  // AWS integration
  "aws.integration.sqs": `${AWS}/integration/sqs.svg`,
  "aws.integration.sns": `${AWS}/integration/sns.svg`,
  "aws.integration.eventbridge": `${AWS}/integration/eventbridge.svg`,
  "aws.integration.api-gateway": `${AWS}/integration/api-gateway.svg`,
  "aws.integration.step-functions": `${AWS}/integration/step-functions.svg`,

  // AWS security
  "aws.security.iam": `${AWS}/security/iam.svg`,
  "aws.security.network-acl": `${AWS}/security/network-acl.svg`,
  "aws.security.waf": `${AWS}/security/waf.svg`,
  "aws.security.kms": `${AWS}/security/kms.svg`,
  "aws.security.secrets-manager": `${AWS}/security/secrets-manager.svg`,
  "aws.security.shield": `${AWS}/security/shield.svg`,

  // AWS monitoring
  "aws.monitoring.cloudwatch": `${AWS}/monitoring/cloudwatch.svg`,
  "aws.monitoring.cloudtrail": `${AWS}/monitoring/cloudtrail.svg`,

  // Google Cloud compute
  "gcp.compute.compute-engine": `${GCP}/compute/compute-engine.svg`,
  "gcp.compute.vm-instance": `${GCP}/compute/vm-instance.svg`,
  "gcp.compute.managed-instance-group": `${GCP}/compute/managed-instance-group.svg`,
  "gcp.compute.gke": `${GCP}/compute/gke.svg`,
  "gcp.compute.cloud-run": `${GCP}/compute/cloud-run.svg`,
  "gcp.compute.cloud-functions": `${GCP}/compute/cloud-functions.svg`,

  // Google Cloud networking
  "gcp.networking.vpc-network": `${GCP}/networking/vpc-network.svg`,
  "gcp.networking.subnet": `${GCP}/networking/subnet.svg`,
  "gcp.networking.firewall-rules": `${GCP}/networking/firewall-rules.svg`,
  "gcp.networking.cloud-router": `${GCP}/networking/cloud-router.svg`,
  "gcp.networking.cloud-nat": `${GCP}/networking/cloud-nat.svg`,
  "gcp.networking.vpn": `${GCP}/networking/vpn.svg`,
  "gcp.networking.cloud-interconnect": `${GCP}/networking/cloud-interconnect.svg`,
  "gcp.networking.routes": `${GCP}/networking/routes.svg`,

  // Google Cloud load balancing
  "gcp.load-balancing.global-external-alb": `${GCP}/load-balancing/global-external-alb.svg`,
  "gcp.load-balancing.regional-external-alb": `${GCP}/load-balancing/regional-external-alb.svg`,
  "gcp.load-balancing.internal-alb": `${GCP}/load-balancing/internal-alb.svg`,
  "gcp.load-balancing.network-load-balancer": `${GCP}/load-balancing/network-load-balancer.svg`,
  "gcp.load-balancing.backend-service": `${GCP}/load-balancing/backend-service.svg`,
  "gcp.load-balancing.health-check": `${GCP}/load-balancing/health-check.svg`,
  "gcp.load-balancing.network-endpoint-group": `${GCP}/load-balancing/network-endpoint-group.svg`,

  // Google Cloud storage
  "gcp.storage.cloud-storage": `${GCP}/storage/cloud-storage.svg`,
  "gcp.storage.persistent-disk": `${GCP}/storage/persistent-disk.svg`,
  "gcp.storage.filestore": `${GCP}/storage/filestore.svg`,

  // Google Cloud databases
  "gcp.databases.cloud-sql": `${GCP}/databases/cloud-sql.svg`,
  "gcp.databases.cloud-spanner": `${GCP}/databases/cloud-spanner.svg`,
  "gcp.databases.firestore": `${GCP}/databases/firestore.svg`,
  "gcp.databases.bigtable": `${GCP}/databases/bigtable.svg`,
  "gcp.databases.memorystore": `${GCP}/databases/memorystore.svg`,

  // Google Cloud integration
  "gcp.integration.pubsub": `${GCP}/integration/pubsub.svg`,
  "gcp.integration.eventarc": `${GCP}/integration/eventarc.svg`,
  "gcp.integration.api-gateway": `${GCP}/integration/api-gateway.svg`,
  "gcp.integration.apigee": `${GCP}/integration/apigee.svg`,
  "gcp.integration.workflows": `${GCP}/integration/workflows.svg`,
  "gcp.integration.dataflow": `${GCP}/integration/dataflow.svg`,

  // Google Cloud security
  "gcp.security.iam": `${GCP}/security/iam.svg`,
  "gcp.security.cloud-kms": `${GCP}/security/cloud-kms.svg`,
  "gcp.security.secret-manager": `${GCP}/security/secret-manager.svg`,

  // Google Cloud monitoring
  "gcp.monitoring.cloud-monitoring": `${GCP}/monitoring/cloud-monitoring.svg`,
  "gcp.monitoring.cloud-logging": `${GCP}/monitoring/cloud-logging.svg`,

  // Generic infrastructure
  "generic.compute.server": GENERIC_ICONS.resource,
  "generic.compute.container": GENERIC_ICONS.resource,
  "generic.networking.network": GENERIC_ICONS.resource,
  "generic.load-balancing.load-balancer": GENERIC_ICONS.resource,
  "generic.storage.storage": GENERIC_ICONS.resource,
  "generic.databases.database": GENERIC_ICONS.resource,
  "generic.integration.queue": GENERIC_ICONS.resource,
  "generic.security.firewall": GENERIC_ICONS.resource,
  "generic.monitoring.monitoring": GENERIC_ICONS.resource,
}

export function getCloudIconPath(serviceId: string | undefined): string | undefined {
  if (!serviceId) return undefined
  return CLOUD_ICONS[serviceId]
}
