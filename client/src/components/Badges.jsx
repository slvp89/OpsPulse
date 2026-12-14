import React from 'react';

const SEVERITY_CLASS = {
  P1: 'badge badge-p1',
  P2: 'badge badge-p2',
  P3: 'badge badge-p3',
  P4: 'badge badge-p4',
};

const STATUS_CLASS = {
  Investigating: 'badge badge-investigating',
  Identified: 'badge badge-identified',
  Monitoring: 'badge badge-monitoring',
  Resolved: 'badge badge-resolved',
  Operational: 'badge badge-operational',
  Degraded: 'badge badge-degraded',
  'Partial Outage': 'badge badge-partial',
  'Major Outage': 'badge badge-major',
  Maintenance: 'badge badge-maintenance',
};

export function SeverityBadge({ severity }) {
  return <span className={SEVERITY_CLASS[severity] || 'badge'}>{severity}</span>;
}

export function StatusBadge({ status }) {
  return <span className={STATUS_CLASS[status] || 'badge'}>{status}</span>;
}
