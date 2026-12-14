import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { Incident } from '../src/models/Incident.js';
import { Service } from '../src/models/Service.js';

const TEST_URI = process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017/opspulse_test';

let app;

before(async () => {
  process.env.NODE_ENV = 'test';
  await connectDatabase(TEST_URI);
  app = createApp();
});

beforeEach(async () => {
  await Incident.deleteMany({});
  await Service.deleteMany({});
});

after(async () => {
  await Incident.deleteMany({});
  await Service.deleteMany({});
  await disconnectDatabase();
});

describe('OpsPulse REST API & MongoDB integration', () => {
  it('returns healthy status when MongoDB is connected', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.database, 'connected');
  });

  it('creates, validates, updates, and protects services', async () => {
    const invalidRes = await request(app).post('/api/services').send({
      name: 'A',
      ownerTeam: 'Core',
      endpointUrl: 'not-a-url',
    });
    assert.equal(invalidRes.status, 400);
    assert.equal(invalidRes.body.success, false);

    const createRes = await request(app).post('/api/services').send({
      name: 'Object Storage',
      ownerTeam: 'Storage Core',
      tier: 'Tier 1 - Critical',
      endpointUrl: 'https://storage.internal/health',
    });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.data.slug, 'object-storage');
    assert.equal(createRes.body.data.status, 'Operational');

    const dupRes = await request(app).post('/api/services').send({
      name: 'Object Storage',
      ownerTeam: 'Storage Core',
    });
    assert.equal(dupRes.status, 409);

    const patchRes = await request(app)
      .patch(`/api/services/${createRes.body.data._id}`)
      .send({ ownerTeam: 'Platform Storage' });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.data.ownerTeam, 'Platform Storage');
  });

  it('syncs service health across full incident lifecycle and computes KPIs', async () => {
    const svcRes = await request(app).post('/api/services').send({
      name: 'API Gateway',
      ownerTeam: 'Edge',
    });
    const serviceId = svcRes.body.data._id;

    // Declare P1 incident -> service should become Major Outage
    const incRes = await request(app).post('/api/incidents').send({
      title: 'Ingress 502 spike across eu-west',
      description: 'Upstream Envoy connections failing TLS handshake with backend pods.',
      serviceId,
      severity: 'P1',
      assignee: 'Sanjay Hegde',
    });
    assert.equal(incRes.status, 201);
    assert.equal(incRes.body.data.incidentKey, 'INC-1001');
    assert.equal(incRes.body.data.timeline.length, 1);

    let servicesList = await request(app).get('/api/services');
    assert.equal(servicesList.body.data[0].status, 'Major Outage');
    assert.equal(servicesList.body.data[0].openIncidentCount, 1);

    const incidentId = incRes.body.data._id;

    // Add timeline entry and action item
    const tlRes = await request(app).post(`/api/incidents/${incidentId}/timeline`).send({
      message: 'Rolled back Envoy listener config to stable revision.',
      status: 'Monitoring',
      author: 'Sanjay Hegde',
    });
    assert.equal(tlRes.status, 201);
    assert.equal(tlRes.body.data.status, 'Monitoring');
    assert.equal(tlRes.body.data.timeline.length, 2);

    const aiRes = await request(app)
      .post(`/api/incidents/${incidentId}/action-items`)
      .send({ text: 'Add TLS handshake synthetic alert' });
    assert.equal(aiRes.status, 201);
    const itemId = aiRes.body.data.actionItems[0]._id;

    const toggleRes = await request(app).patch(
      `/api/incidents/${incidentId}/action-items/${itemId}`
    );
    assert.equal(toggleRes.status, 200);
    assert.equal(toggleRes.body.data.actionItems[0].completed, true);

    // Prevent non-forced service deletion while incident exists
    const blockedDelete = await request(app).delete(`/api/services/${serviceId}`);
    assert.equal(blockedDelete.status, 409);

    // Resolve incident -> service returns to Operational and resolvedAt is set
    const resolveRes = await request(app).patch(`/api/incidents/${incidentId}`).send({
      status: 'Resolved',
      rootCause: 'Mismatched ALPN protocol list in Envoy v2.14 config.',
    });
    assert.equal(resolveRes.status, 200);
    assert.ok(resolveRes.body.data.resolvedAt);

    servicesList = await request(app).get('/api/services');
    assert.equal(servicesList.body.data[0].status, 'Operational');
    assert.equal(servicesList.body.data[0].openIncidentCount, 0);

    // Search & stats verification
    const searchRes = await request(app).get('/api/incidents?search=Envoy&status=Resolved');
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.data.length, 1);

    const statsRes = await request(app).get('/api/incidents/stats');
    assert.equal(statsRes.status, 200);
    assert.equal(statsRes.body.data.openIncidents, 0);
    assert.equal(statsRes.body.data.resolvedIncidents, 1);
    assert.equal(typeof statsRes.body.data.mttrMinutes, 'number');

    // Force delete service cleans up linked incident
    const forceDel = await request(app).delete(`/api/services/${serviceId}?force=true`);
    assert.equal(forceDel.status, 200);
  });

  it('returns structured 400 and 404 responses for bad IDs and unknown routes', async () => {
    const badId = await request(app).get('/api/incidents/not-an-object-id');
    assert.equal(badId.status, 400);
    assert.equal(badId.body.success, false);

    const missing = await request(app).get('/api/unknown-route');
    assert.equal(missing.status, 404);
    assert.equal(missing.body.success, false);
  });
});
