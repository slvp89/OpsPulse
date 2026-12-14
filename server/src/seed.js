import 'dotenv/config';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { Incident } from './models/Incident.js';
import { Service } from './models/Service.js';
import { syncServiceHealth } from './utils/serviceHealth.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/opspulse';

async function seed() {
  await connectDatabase(MONGODB_URI);

  await Incident.deleteMany({});
  await Service.deleteMany({});

  const services = await Service.insertMany([
    {
      name: 'Cloud API Gateway',
      slug: 'cloud-api-gateway',
      ownerTeam: 'Platform Edge',
      tier: 'Tier 1 - Critical',
      endpointUrl: 'https://api.frigga-demo.internal/health',
      description: 'Primary ingress proxy, TLS termination, and rate-limiting layer.',
    },
    {
      name: 'Auth & IAM Service',
      slug: 'auth-iam-service',
      ownerTeam: 'Security Core',
      tier: 'Tier 1 - Critical',
      endpointUrl: 'https://auth.frigga-demo.internal/health',
      description: 'JWT token issuance, SSO federation, and RBAC policy evaluation.',
    },
    {
      name: 'Compute Provisioner',
      slug: 'compute-provisioner',
      ownerTeam: 'Infra Orchestration',
      tier: 'Tier 1 - Critical',
      endpointUrl: 'https://compute.frigga-demo.internal/health',
      description: 'VM/GPU node scheduling and lifecycle automation worker.',
    },
    {
      name: 'Billing & Metering',
      slug: 'billing-metering',
      ownerTeam: 'FinOps',
      tier: 'Tier 2 - High',
      endpointUrl: 'https://billing.frigga-demo.internal/health',
      description: 'Hourly resource usage aggregation and invoice pipeline.',
    },
  ]);

  const [gateway, auth, compute, billing] = services;
  const now = Date.now();

  await Incident.create([
    {
      incidentKey: 'INC-1001',
      title: 'Elevated 502 Bad Gateway rate on EU-West ingress nodes',
      description:
        'Ingress telemetry shows ~4.8% 502 responses after upstream keep-alive timeout change during deployment v2.14.0.',
      service: gateway._id,
      severity: 'P2',
      status: 'Identified',
      assignee: 'Sanjay Hegde',
      rootCause: 'Upstream idle connection timeout mismatch between Envoy proxy and backend pods.',
      timeline: [
        {
          status: 'Investigating',
          message: 'Alert triggered: 5xx rate crossed 2% threshold on eu-west-1 ingress.',
          author: 'AlertManager',
          createdAt: new Date(now - 75 * 60 * 1000),
        },
        {
          status: 'Identified',
          message: 'Correlated spikes with Envoy keep-alive timeout mismatch; preparing config rollback.',
          author: 'Sanjay Hegde',
          createdAt: new Date(now - 40 * 60 * 1000),
        },
      ],
      actionItems: [
        { text: 'Align Envoy upstream idle_timeout to 65s', completed: true },
        { text: 'Add synthetic canary check for keep-alive reuse', completed: false },
      ],
      createdAt: new Date(now - 75 * 60 * 1000),
    },
    {
      incidentKey: 'INC-1002',
      title: 'GPU worker queue lag exceeding 5 minutes',
      description:
        'Provisioning requests for A100 instances are queued longer than SLA due to stale lock cleanup.',
      service: compute._id,
      severity: 'P1',
      status: 'Investigating',
      assignee: 'Aarav Nair',
      timeline: [
        {
          status: 'Investigating',
          message: 'Queue depth reached 42 pending allocations; inspecting Redis lock TTLs.',
          author: 'Aarav Nair',
          createdAt: new Date(now - 25 * 60 * 1000),
        },
      ],
      actionItems: [{ text: 'Inspect scheduler lease renewal logs', completed: false }],
      createdAt: new Date(now - 25 * 60 * 1000),
    },
    {
      incidentKey: 'INC-1003',
      title: 'Delayed hourly usage rollup for enterprise tenants',
      description:
        'Hourly cron worker took 18 minutes instead of 2 minutes due to missing composite index on usage_events.',
      service: billing._id,
      severity: 'P3',
      status: 'Resolved',
      assignee: 'Meera Kulkarni',
      rootCause: 'Unindexed query scan on usage_events(tenant_id, window_start).',
      timeline: [
        {
          status: 'Investigating',
          message: 'Metering job latency alert fired for 11:00 UTC batch.',
          author: 'Meera Kulkarni',
          createdAt: new Date(now - 240 * 60 * 1000),
        },
        {
          status: 'Monitoring',
          message: 'Created compound index concurrently; batch duration dropped to 45s.',
          author: 'Meera Kulkarni',
          createdAt: new Date(now - 195 * 60 * 1000),
        },
        {
          status: 'Resolved',
          message: 'Three consecutive hourly rollups completed within SLA.',
          author: 'Meera Kulkarni',
          createdAt: new Date(now - 180 * 60 * 1000),
        },
      ],
      actionItems: [{ text: 'Add query plan check to CI migrations', completed: true }],
      createdAt: new Date(now - 240 * 60 * 1000),
      resolvedAt: new Date(now - 180 * 60 * 1000),
    },
  ]);

  for (const svc of services) {
    await syncServiceHealth(svc._id);
  }

  console.log(`Seeded ${services.length} services and 3 sample incidents.`);
  await disconnectDatabase();
}

seed().catch(async (err) => {
  console.error('Seed failed:', err);
  await disconnectDatabase();
  process.exit(1);
});
