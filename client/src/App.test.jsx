import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App.jsx';

const mockServices = [
  {
    _id: 'svc-1',
    name: 'Cloud API Gateway',
    ownerTeam: 'Platform Edge',
    tier: 'Tier 1 - Critical',
    status: 'Partial Outage',
    openIncidentCount: 1,
    description: 'Primary ingress proxy.',
  },
];

const mockIncidents = [
  {
    _id: 'inc-1',
    incidentKey: 'INC-1001',
    title: 'Elevated 502 Bad Gateway rate',
    description: 'Upstream keep-alive timeout mismatch causing intermittent 502s.',
    service: { _id: 'svc-1', name: 'Cloud API Gateway' },
    severity: 'P2',
    status: 'Identified',
    assignee: 'Sanjay Hegde',
    rootCause: '',
    timeline: [
      {
        _id: 'tl-1',
        status: 'Investigating',
        message: 'Alert triggered on eu-west ingress.',
        author: 'AlertManager',
        createdAt: '2026-12-14T10:00:00.000Z',
      },
    ],
    actionItems: [],
    createdAt: '2026-12-14T10:00:00.000Z',
  },
];

const mockStats = {
  totalIncidents: 1,
  openIncidents: 1,
  resolvedIncidents: 0,
  openBySeverity: { P1: 0, P2: 1, P3: 0, P4: 0 },
  mttrMinutes: null,
  totalServices: 1,
  servicesByStatus: { 'Partial Outage': 1 },
};

describe('OpsPulse React Dashboard', () => {
  beforeEach(() => {
    globalThis.fetch = vi.fn((url) => {
      const target = String(url);
      let payload = { success: true, data: [] };
      if (target.includes('/services')) {
        payload = { success: true, data: mockServices };
      } else if (target.includes('/incidents/stats')) {
        payload = { success: true, data: mockStats };
      } else if (target.includes('/incidents')) {
        payload = { success: true, data: mockIncidents };
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(payload),
      });
    });
  });

  it('renders KPIs, services, and incident queue and opens detail panel', async () => {
    render(<App />);

    expect(await screen.findByText('INC-1001')).toBeInTheDocument();
    expect(screen.getByText('Elevated 502 Bad Gateway rate')).toBeInTheDocument();
    expect(screen.getByText('Open Incidents')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Elevated 502 Bad Gateway rate'));

    await waitFor(() => {
      expect(screen.getByLabelText('Incident details')).toBeInTheDocument();
    });
    expect(screen.getByText('Alert triggered on eu-west ingress.')).toBeInTheDocument();
  });

  it('opens Declare Incident modal when clicking + Declare Incident', async () => {
    render(<App />);
    await screen.findByText('INC-1001');

    fireEvent.click(screen.getByRole('button', { name: '+ Declare Incident' }));
    expect(screen.getByRole('dialog', { name: 'Report New Incident' })).toBeInTheDocument();
  });

  it('refetches incidents with expected query parameters when filtering by status or severity', async () => {
    render(<App />);
    await screen.findByText('INC-1001');

    const incidentFetchUrls = () =>
      globalThis.fetch.mock.calls
        .map(([url]) => String(url))
        .filter(
          (url) => url.includes('/incidents') && !url.includes('/incidents/stats'),
        );

    fireEvent.change(screen.getByLabelText('Filter by status'), {
      target: { value: 'Investigating' },
    });

    await waitFor(() => {
      expect(
        incidentFetchUrls().some((url) => url.includes('status=Investigating')),
      ).toBe(true);
    });

    fireEvent.change(screen.getByLabelText('Filter by severity'), {
      target: { value: 'P1' },
    });

    await waitFor(() => {
      expect(incidentFetchUrls().some((url) => url.includes('severity=P1'))).toBe(
        true,
      );
    });
  });
});
