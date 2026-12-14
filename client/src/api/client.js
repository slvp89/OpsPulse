const API_BASE = import.meta.env.VITE_API_URL || '/api';

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const details = payload?.error?.details
      ?.map((d) => d.message)
      .join('; ');
    const message =
      details || payload?.error?.message || `Request failed (${response.status})`;
    throw new Error(message);
  }

  return payload;
}

export const api = {
  health: () => request('/health'),

  getStats: () => request('/incidents/stats'),

  listServices: () => request('/services'),
  createService: (body) =>
    request('/services', { method: 'POST', body: JSON.stringify(body) }),
  updateService: (id, body) =>
    request(`/services/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteService: (id, force = false) =>
    request(`/services/${id}${force ? '?force=true' : ''}`, { method: 'DELETE' }),

  listIncidents: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value && value !== 'ALL') query.set(key, value);
    });
    const qs = query.toString();
    return request(`/incidents${qs ? `?${qs}` : ''}`);
  },
  createIncident: (body) =>
    request('/incidents', { method: 'POST', body: JSON.stringify(body) }),
  updateIncident: (id, body) =>
    request(`/incidents/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteIncident: (id) =>
    request(`/incidents/${id}`, { method: 'DELETE' }),
  addTimelineEntry: (id, body) =>
    request(`/incidents/${id}/timeline`, { method: 'POST', body: JSON.stringify(body) }),
  addActionItem: (id, text) =>
    request(`/incidents/${id}/action-items`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
  toggleActionItem: (id, itemId) =>
    request(`/incidents/${id}/action-items/${itemId}`, { method: 'PATCH' }),
};
