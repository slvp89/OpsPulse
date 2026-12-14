import React, { useEffect, useState } from 'react';
import { SeverityBadge, StatusBadge } from './Badges.jsx';

const STATUSES = ['Investigating', 'Identified', 'Monitoring', 'Resolved'];
const SEVERITIES = ['P1', 'P2', 'P3', 'P4'];

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString();
}

export function IncidentDetailPanel({
  incident,
  onClose,
  onUpdateIncident,
  onAddTimeline,
  onAddActionItem,
  onToggleActionItem,
  onDeleteIncident,
}) {
  const [status, setStatus] = useState(incident.status);
  const [severity, setSeverity] = useState(incident.severity);
  const [assignee, setAssignee] = useState(incident.assignee || '');
  const [rootCause, setRootCause] = useState(incident.rootCause || '');
  const [timelineMsg, setTimelineMsg] = useState('');
  const [timelineAuthor, setTimelineAuthor] = useState('');
  const [actionText, setActionText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setStatus(incident.status);
    setSeverity(incident.severity);
    setAssignee(incident.assignee || '');
    setRootCause(incident.rootCause || '');
    setError('');
  }, [incident]);

  const handleSaveMetadata = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await onUpdateIncident(incident._id, {
        status,
        severity,
        assignee: assignee.trim() || 'Unassigned',
        rootCause,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleTimelineSubmit = async (e) => {
    e.preventDefault();
    if (!timelineMsg.trim()) return;
    setError('');
    setBusy(true);
    try {
      await onAddTimeline(incident._id, {
        message: timelineMsg.trim(),
        status,
        author: timelineAuthor.trim() || assignee.trim() || 'On-Call Engineer',
      });
      setTimelineMsg('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleActionSubmit = async (e) => {
    e.preventDefault();
    if (!actionText.trim()) return;
    setError('');
    setBusy(true);
    try {
      await onAddActionItem(incident._id, actionText.trim());
      setActionText('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside className="detail-panel" aria-label="Incident details">
      <div className="detail-header">
        <div>
          <div className="badge-row">
            <span className="key-pill">{incident.incidentKey}</span>
            <SeverityBadge severity={incident.severity} />
            <StatusBadge status={incident.status} />
          </div>
          <h2>{incident.title}</h2>
          <p className="muted small">
            Service: <strong>{incident.service?.name || 'Unknown'}</strong> · Opened{' '}
            {formatDate(incident.createdAt)}
            {incident.resolvedAt ? ` · Resolved ${formatDate(incident.resolvedAt)}` : ''}
          </p>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close detail panel">
          ✕
        </button>
      </div>

      {error && <div className="alert-error">{error}</div>}

      <p className="detail-description">{incident.description}</p>

      <form onSubmit={handleSaveMetadata} className="detail-section form-stack">
        <h3>Triage &amp; Postmortem Details</h3>
        <div className="form-row-3">
          <label>
            Status
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <label>
            Severity
            <select value={severity} onChange={(e) => setSeverity(e.target.value)}>
              {SEVERITIES.map((sev) => (
                <option key={sev} value={sev}>
                  {sev}
                </option>
              ))}
            </select>
          </label>

          <label>
            Assignee
            <input
              type="text"
              value={assignee}
              onChange={(e) => setAssignee(e.target.value)}
              placeholder="Unassigned"
            />
          </label>
        </div>

        <label>
          Root Cause Summary
          <textarea
            rows={2}
            value={rootCause}
            onChange={(e) => setRootCause(e.target.value)}
            placeholder="Document root cause findings once identified..."
          />
        </label>

        <div className="detail-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            Save Triage Changes
          </button>
          <button
            type="button"
            className="btn btn-danger-outline"
            disabled={busy}
            onClick={() => onDeleteIncident(incident)}
          >
            Delete Incident
          </button>
        </div>
      </form>

      <section className="detail-section">
        <h3>Investigation Timeline ({incident.timeline?.length || 0})</h3>
        <form onSubmit={handleTimelineSubmit} className="inline-timeline-form">
          <input
            type="text"
            value={timelineMsg}
            onChange={(e) => setTimelineMsg(e.target.value)}
            placeholder="Add status update or investigation note..."
          />
          <input
            type="text"
            value={timelineAuthor}
            onChange={(e) => setTimelineAuthor(e.target.value)}
            placeholder="Author"
            className="author-input"
          />
          <button type="submit" className="btn btn-secondary" disabled={busy || !timelineMsg.trim()}>
            Post Update
          </button>
        </form>

        <ul className="timeline-list">
          {[...(incident.timeline || [])].reverse().map((entry, idx) => (
            <li key={entry._id || idx} className="timeline-item">
              <div className="timeline-meta">
                <StatusBadge status={entry.status} />
                <span className="small muted">
                  {entry.author} · {formatDate(entry.createdAt)}
                </span>
              </div>
              <p>{entry.message}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="detail-section">
        <h3>Follow-up Action Items</h3>
        <form onSubmit={handleActionSubmit} className="inline-action-form">
          <input
            type="text"
            value={actionText}
            onChange={(e) => setActionText(e.target.value)}
            placeholder="Add remediation or prevention action item..."
          />
          <button type="submit" className="btn btn-secondary" disabled={busy || !actionText.trim()}>
            Add
          </button>
        </form>

        <ul className="checklist">
          {(incident.actionItems || []).length === 0 ? (
            <li className="muted small">No follow-up action items yet.</li>
          ) : (
            incident.actionItems.map((item) => (
              <li key={item._id}>
                <label className="check-item">
                  <input
                    type="checkbox"
                    checked={item.completed}
                    onChange={() => onToggleActionItem(incident._id, item._id)}
                  />
                  <span className={item.completed ? 'completed-text' : ''}>{item.text}</span>
                </label>
              </li>
            ))
          )}
        </ul>
      </section>
    </aside>
  );
}
