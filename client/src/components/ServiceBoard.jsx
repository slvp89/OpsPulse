import React from 'react';
import { StatusBadge } from './Badges.jsx';

export function ServiceBoard({ services, onAddService, onEditService, onDeleteService }) {
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>Monitored Services</h2>
          <p className="muted">
            Health automatically reflects the highest-severity open incident unless set to Maintenance.
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={onAddService}>
          + Register Service
        </button>
      </div>

      {services.length === 0 ? (
        <div className="empty-state">
          <p>No services registered yet. Add your first service to start tracking incidents.</p>
        </div>
      ) : (
        <div className="service-grid">
          {services.map((service) => (
            <article key={service._id} className="service-card">
              <div className="service-card-top">
                <div>
                  <h3>{service.name}</h3>
                  <span className="muted small">
                    {service.ownerTeam} · {service.tier}
                  </span>
                </div>
                <StatusBadge status={service.status} />
              </div>

              {service.description && (
                <p className="service-desc">{service.description}</p>
              )}

              <div className="service-card-footer">
                <span className="small muted">
                  {service.openIncidentCount} open incident{service.openIncidentCount === 1 ? '' : 's'}
                </span>
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn-link"
                    onClick={() => onEditService(service)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn-link danger"
                    onClick={() => onDeleteService(service)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
