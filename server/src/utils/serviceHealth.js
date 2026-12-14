import { Incident } from '../models/Incident.js';
import { Service } from '../models/Service.js';

const SEVERITY_TO_SERVICE_STATUS = {
  P1: 'Major Outage',
  P2: 'Partial Outage',
  P3: 'Degraded',
  P4: 'Degraded',
};

const SEVERITY_RANK = { P1: 1, P2: 2, P3: 3, P4: 4 };

/**
 * Automatically updates a service's operational status based on its open incidents,
 * unless the service is explicitly placed in Maintenance mode.
 */
export async function syncServiceHealth(serviceId) {
  const service = await Service.findById(serviceId);
  if (!service || service.status === 'Maintenance') {
    return service;
  }

  const openIncidents = await Incident.find(
    { service: serviceId, status: { $ne: 'Resolved' } },
    { severity: 1 }
  ).lean();

  if (openIncidents.length === 0) {
    service.status = 'Operational';
  } else {
    openIncidents.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
    const highestSeverity = openIncidents[0].severity;
    service.status = SEVERITY_TO_SERVICE_STATUS[highestSeverity] || 'Degraded';
  }

  await service.save();
  return service;
}
