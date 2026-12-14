import React, { useState } from 'react';

const SEVERITIES = ['P1', 'P2', 'P3', 'P4'];

export function IncidentModal({ services, onClose, onCreate }) {
  const [form, setForm] = useState({
    title: '',
    serviceId: services[0]?._id || '',
    severity: 'P2',
    assignee: '',
    description: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.serviceId) {
      setError('Please select an affected service.');
      return;
    }
    if (form.title.trim().length < 4) {
      setError('Incident title must be at least 4 characters.');
      return;
    }
    if (form.description.trim().length < 10) {
      setError('Description must be at least 10 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await onCreate(form);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Report New Incident">
      <div className="modal">
        <div className="modal-header">
          <h3>Report New Incident</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="form-stack">
          {error && <div className="alert-error">{error}</div>}

          <label>
            Incident Title *
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Elevated latency on EU-West API Gateway"
              required
            />
          </label>

          <div className="form-row">
            <label>
              Affected Service *
              <select
                value={form.serviceId}
                onChange={(e) => setForm({ ...form, serviceId: e.target.value })}
                required
              >
                {services.length === 0 && <option value="">No services available</option>}
                {services.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Severity *
              <select
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value })}
              >
                {SEVERITIES.map((sev) => (
                  <option key={sev} value={sev}>
                    {sev}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label>
            Assignee (optional)
            <input
              type="text"
              value={form.assignee}
              onChange={(e) => setForm({ ...form, assignee: e.target.value })}
              placeholder="e.g. Sanjay Hegde"
            />
          </label>

          <label>
            Impact &amp; Initial Symptoms *
            <textarea
              rows={4}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe customer impact, error rates, affected regions, and initial signals..."
              required
            />
          </label>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting || services.length === 0}
            >
              {submitting ? 'Creating...' : 'Declare Incident'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
