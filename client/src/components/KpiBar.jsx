import React from 'react';

export function KpiBar({ stats }) {
  const openCount = stats?.openIncidents ?? 0;
  const p1Count = stats?.openBySeverity?.P1 ?? 0;
  const mttr = stats?.mttrMinutes != null ? `${stats.mttrMinutes}m` : '—';
  const operational = stats?.servicesByStatus?.Operational ?? 0;
  const totalServices = stats?.totalServices ?? 0;

  return (
    <section className="kpi-grid" aria-label="Operational summary">
      <div className="kpi-card">
        <span className="kpi-label">Open Incidents</span>
        <strong className="kpi-value">{openCount}</strong>
        <span className="kpi-sub">
          {stats?.resolvedIncidents ?? 0} resolved total
        </span>
      </div>

      <div className="kpi-card kpi-card-alert">
        <span className="kpi-label">Active P1 Critical</span>
        <strong className="kpi-value">{p1Count}</strong>
        <span className="kpi-sub">
          P2: {stats?.openBySeverity?.P2 ?? 0} · P3/P4:{' '}
          {(stats?.openBySeverity?.P3 ?? 0) + (stats?.openBySeverity?.P4 ?? 0)}
        </span>
      </div>

      <div className="kpi-card">
        <span className="kpi-label">Services Operational</span>
        <strong className="kpi-value">
          {operational} / {totalServices}
        </strong>
        <span className="kpi-sub">Synced automatically from active incidents</span>
      </div>

      <div className="kpi-card">
        <span className="kpi-label">Mean Time to Resolve</span>
        <strong className="kpi-value">{mttr}</strong>
        <span className="kpi-sub">Across resolved incidents</span>
      </div>
    </section>
  );
}
