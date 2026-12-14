import React, { useCallback, useEffect, useState } from 'react';
import { api } from './api/client.js';
import { SeverityBadge, StatusBadge } from './components/Badges.jsx';
import { IncidentDetailPanel } from './components/IncidentDetailPanel.jsx';
import { IncidentModal } from './components/IncidentModal.jsx';
import { KpiBar } from './components/KpiBar.jsx';
import { ServiceBoard } from './components/ServiceBoard.jsx';
import { ServiceModal } from './components/ServiceModal.jsx';

export default function App() {
  const [services, setServices] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [stats, setStats] = useState(null);
  const [filters, setFilters] = useState({
    status: 'ALL',
    severity: 'ALL',
    serviceId: 'ALL',
    search: '',
  });
  const [selectedIncidentId, setSelectedIncidentId] = useState(null);
  const [showIncidentModal, setShowIncidentModal] = useState(false);
  const [editingService, setEditingService] = useState(undefined);
  const [loading, setLoading] = useState(true);
  const [bannerError, setBannerError] = useState('');

  const loadWorkspace = useCallback(async () => {
    try {
      setBannerError('');
      const [servicesRes, incidentsRes, statsRes] = await Promise.all([
        api.listServices(),
        api.listIncidents(filters),
        api.getStats(),
      ]);
      setServices(servicesRes.data);
      setIncidents(incidentsRes.data);
      setStats(statsRes.data);
    } catch (err) {
      setBannerError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const selectedIncident =
    incidents.find((inc) => inc._id === selectedIncidentId) || null;

  const handleCreateIncident = async (payload) => {
    const res = await api.createIncident(payload);
    setSelectedIncidentId(res.data._id);
    await loadWorkspace();
  };

  const handleUpdateIncident = async (id, payload) => {
    await api.updateIncident(id, payload);
    await loadWorkspace();
  };

  const handleAddTimeline = async (id, payload) => {
    await api.addTimelineEntry(id, payload);
    await loadWorkspace();
  };

  const handleAddActionItem = async (id, text) => {
    await api.addActionItem(id, text);
    await loadWorkspace();
  };

  const handleToggleActionItem = async (id, itemId) => {
    await api.toggleActionItem(id, itemId);
    await loadWorkspace();
  };

  const handleDeleteIncident = async (incident) => {
    if (!window.confirm(`Delete ${incident.incidentKey}: "${incident.title}"?`)) {
      return;
    }
    await api.deleteIncident(incident._id);
    if (selectedIncidentId === incident._id) {
      setSelectedIncidentId(null);
    }
    await loadWorkspace();
  };

  const handleSaveService = async (payload, serviceId) => {
    if (serviceId) {
      await api.updateService(serviceId, payload);
    } else {
      await api.createService(payload);
    }
    await loadWorkspace();
  };

  const handleDeleteService = async (service) => {
    try {
      await api.deleteService(service._id, false);
      await loadWorkspace();
    } catch (err) {
      if (err.message.includes('reference it')) {
        const confirmed = window.confirm(
          `${err.message}\n\nDelete "${service.name}" AND all linked incidents?`
        );
        if (confirmed) {
          await api.deleteService(service._id, true);
          await loadWorkspace();
        }
      } else {
        setBannerError(err.message);
      }
    }
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-dot" aria-hidden="true" />
            <div>
              <h1>OpsPulse</h1>
              <p className="muted small">Service Health &amp; Incident Management Console</p>
            </div>
          </div>
          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setEditingService(null)}
            >
              + Service
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowIncidentModal(true)}
              disabled={services.length === 0}
            >
              + Declare Incident
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        {bannerError && (
          <div className="alert-error" role="alert">
            <span>{bannerError}</span>
            <button type="button" className="btn-link" onClick={loadWorkspace}>
              Retry
            </button>
          </div>
        )}

        <KpiBar stats={stats} />

        <ServiceBoard
          services={services}
          onAddService={() => setEditingService(null)}
          onEditService={(svc) => setEditingService(svc)}
          onDeleteService={handleDeleteService}
        />

        <section className={`workspace-split ${selectedIncident ? 'has-detail' : ''}`}>
          <div className="panel">
            <div className="panel-header">
              <div>
                <h2>Incident Queue</h2>
                <p className="muted">
                  Click an incident to triage, post timeline updates, or track postmortem items.
                </p>
              </div>
              <span className="small muted">{incidents.length} shown</span>
            </div>

            <div className="filter-bar">
              <input
                type="search"
                aria-label="Search incidents"
                placeholder="Search key, title, assignee..."
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              />

              <select
                aria-label="Filter by status"
                value={filters.status}
                onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              >
                <option value="ALL">All Statuses</option>
                <option value="OPEN">Open Only</option>
                <option value="Investigating">Investigating</option>
                <option value="Identified">Identified</option>
                <option value="Monitoring">Monitoring</option>
                <option value="Resolved">Resolved</option>
              </select>

              <select
                aria-label="Filter by severity"
                value={filters.severity}
                onChange={(e) => setFilters({ ...filters, severity: e.target.value })}
              >
                <option value="ALL">All Severities</option>
                <option value="P1">P1 - Critical</option>
                <option value="P2">P2 - High</option>
                <option value="P3">P3 - Medium</option>
                <option value="P4">P4 - Low</option>
              </select>

              <select
                aria-label="Filter by service"
                value={filters.serviceId}
                onChange={(e) => setFilters({ ...filters, serviceId: e.target.value })}
              >
                <option value="ALL">All Services</option>
                {services.map((svc) => (
                  <option key={svc._id} value={svc._id}>
                    {svc.name}
                  </option>
                ))}
              </select>
            </div>

            {loading ? (
              <div className="empty-state">Loading incidents...</div>
            ) : incidents.length === 0 ? (
              <div className="empty-state">
                <p>No incidents match the current filters.</p>
              </div>
            ) : (
              <div className="incident-list">
                {incidents.map((incident) => (
                  <button
                    key={incident._id}
                    type="button"
                    className={`incident-row ${
                      selectedIncidentId === incident._id ? 'selected' : ''
                    }`}
                    onClick={() => setSelectedIncidentId(incident._id)}
                  >
                    <div className="incident-row-top">
                      <div className="badge-row">
                        <span className="key-pill">{incident.incidentKey}</span>
                        <SeverityBadge severity={incident.severity} />
                        <StatusBadge status={incident.status} />
                      </div>
                      <span className="small muted">
                        {incident.service?.name || 'Unknown service'}
                      </span>
                    </div>
                    <strong className="incident-title">{incident.title}</strong>
                    <div className="incident-row-meta small muted">
                      <span>Assignee: {incident.assignee}</span>
                      <span>{incident.timeline?.length || 0} updates</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {selectedIncident && (
            <IncidentDetailPanel
              incident={selectedIncident}
              onClose={() => setSelectedIncidentId(null)}
              onUpdateIncident={handleUpdateIncident}
              onAddTimeline={handleAddTimeline}
              onAddActionItem={handleAddActionItem}
              onToggleActionItem={handleToggleActionItem}
              onDeleteIncident={handleDeleteIncident}
            />
          )}
        </section>
      </main>

      {showIncidentModal && (
        <IncidentModal
          services={services}
          onClose={() => setShowIncidentModal(false)}
          onCreate={handleCreateIncident}
        />
      )}

      {editingService !== undefined && (
        <ServiceModal
          service={editingService}
          onClose={() => setEditingService(undefined)}
          onSave={handleSaveService}
        />
      )}
    </div>
  );
}
