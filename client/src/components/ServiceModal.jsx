import React, { useState } from 'react';

const TIERS = ['Tier 1 - Critical', 'Tier 2 - High', 'Tier 3 - Standard'];
const STATUSES = ['Operational', 'Degraded', 'Partial Outage', 'Major Outage', 'Maintenance'];

export function ServiceModal({ service, onClose, onSave }) {
  const isEdit = Boolean(service);
  const [form, setForm] = useState({
    name: service?.name || '',
    ownerTeam: service?.ownerTeam || '',
    tier: service?.tier || 'Tier 2 - High',
    status: service?.status || 'Operational',
    endpointUrl: service?.endpointUrl || '',
    description: service?.description || '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.name.trim().length < 2) {
      setError('Service name must be at least 2 characters.');
      return;
    }
    if (form.ownerTeam.trim().length < 2) {
      setError('Owner team must be at least 2 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await onSave(form, service?._id);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={isEdit ? 'Edit Service' : 'Register Service'}>
      <div className="modal">
        <div className="modal-header">
          <h3>{isEdit ? `Edit ${service.name}` : 'Register New Service'}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="form-stack">
          {error && <div className="alert-error">{error}</div>}

          <label>
            Service Name *
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Cloud Object Storage"
              required
            />
          </label>

          <div className="form-row">
            <label>
              Owner Team *
              <input
                type="text"
                value={form.ownerTeam}
                onChange={(e) => setForm({ ...form, ownerTeam: e.target.value })}
                placeholder="e.g. Storage Core"
                required
              />
            </label>

            <label>
              Service Tier
              <select
                value={form.tier}
                onChange={(e) => setForm({ ...form, tier: e.target.value })}
              >
                {TIERS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {isEdit && (
            <label>
              Status Override
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label>
            Health Endpoint URL (optional)
            <input
              type="url"
              value={form.endpointUrl}
              onChange={(e) => setForm({ ...form, endpointUrl: e.target.value })}
              placeholder="https://status.example.com/health"
            />
          </label>

          <label>
            Description
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Brief summary of responsibilities and dependencies..."
            />
          </label>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Service'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
