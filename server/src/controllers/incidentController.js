import mongoose from 'mongoose';
import { Incident, INCIDENT_STATUSES } from '../models/Incident.js';
import { Service } from '../models/Service.js';
import { ApiError, asyncHandler } from '../middleware/errorHandler.js';
import { syncServiceHealth } from '../utils/serviceHealth.js';

const POPULATE_SERVICE = { path: 'service', select: 'name slug ownerTeam tier status' };

export const listIncidents = asyncHandler(async (req, res) => {
  const { status, severity, serviceId, search } = req.query;
  const filter = {};

  if (status && status !== 'ALL') {
    filter.status = status === 'OPEN' ? { $ne: 'Resolved' } : status;
  }
  if (severity && severity !== 'ALL') {
    filter.severity = severity;
  }
  if (serviceId && serviceId !== 'ALL') {
    if (!mongoose.isValidObjectId(serviceId)) {
      throw new ApiError(400, 'Invalid serviceId filter');
    }
    filter.service = serviceId;
  }
  if (search && search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ title: regex }, { incidentKey: regex }, { assignee: regex }, { description: regex }];
  }

  const incidents = await Incident.find(filter)
    .populate(POPULATE_SERVICE)
    .sort({ createdAt: -1 })
    .lean();

  res.json({ success: true, data: incidents });
});

export const getIncidentStats = asyncHandler(async (req, res) => {
  const [statusGroups, openSeverityGroups, mttrAgg, serviceTotals] = await Promise.all([
    Incident.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Incident.aggregate([
      { $match: { status: { $ne: 'Resolved' } } },
      { $group: { _id: '$severity', count: { $sum: 1 } } },
    ]),
    Incident.aggregate([
      { $match: { status: 'Resolved', resolvedAt: { $ne: null } } },
      {
        $project: {
          durationMs: { $subtract: ['$resolvedAt', '$createdAt'] },
        },
      },
      { $group: { _id: null, avgMs: { $avg: '$durationMs' } } },
    ]),
    Service.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);

  const byStatus = { Investigating: 0, Identified: 0, Monitoring: 0, Resolved: 0 };
  for (const row of statusGroups) {
    if (row._id in byStatus) byStatus[row._id] = row.count;
  }

  const openBySeverity = { P1: 0, P2: 0, P3: 0, P4: 0 };
  for (const row of openSeverityGroups) {
    if (row._id in openBySeverity) openBySeverity[row._id] = row.count;
  }

  const openIncidents = byStatus.Investigating + byStatus.Identified + byStatus.Monitoring;
  const totalIncidents = openIncidents + byStatus.Resolved;
  const mttrMinutes = mttrAgg[0]?.avgMs != null ? Math.round(mttrAgg[0].avgMs / 60000) : null;

  const servicesByStatus = {};
  let totalServices = 0;
  for (const row of serviceTotals) {
    servicesByStatus[row._id] = row.count;
    totalServices += row.count;
  }

  res.json({
    success: true,
    data: {
      totalIncidents,
      openIncidents,
      resolvedIncidents: byStatus.Resolved,
      byStatus,
      openBySeverity,
      mttrMinutes,
      totalServices,
      servicesByStatus,
    },
  });
});

export const getIncidentById = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id).populate(POPULATE_SERVICE);
  if (!incident) {
    throw new ApiError(404, 'Incident not found');
  }
  res.json({ success: true, data: incident });
});

export const createIncident = asyncHandler(async (req, res) => {
  const { title, description, serviceId, severity, assignee, author } = req.body;

  if (!serviceId || !mongoose.isValidObjectId(serviceId)) {
    throw new ApiError(400, 'A valid serviceId is required');
  }

  const service = await Service.findById(serviceId);
  if (!service) {
    throw new ApiError(404, 'Target service not found');
  }

  const incident = await Incident.create({
    title,
    description,
    service: service._id,
    severity: severity || 'P2',
    assignee: assignee || 'Unassigned',
    timeline: [
      {
        status: 'Investigating',
        message: `Incident opened for ${service.name} (${severity || 'P2'}). Initial triage started.`,
        author: author || assignee || 'On-Call Engineer',
      },
    ],
  });

  await syncServiceHealth(service._id);
  const populated = await Incident.findById(incident._id).populate(POPULATE_SERVICE);

  res.status(201).json({ success: true, data: populated });
});

export const updateIncident = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { title, description, severity, status, assignee, rootCause, updateMessage, author } =
    req.body;

  const incident = await Incident.findById(id);
  if (!incident) {
    throw new ApiError(404, 'Incident not found');
  }

  const previousStatus = incident.status;
  if (title !== undefined) incident.title = title;
  if (description !== undefined) incident.description = description;
  if (severity !== undefined) incident.severity = severity;
  if (assignee !== undefined) incident.assignee = assignee || 'Unassigned';
  if (rootCause !== undefined) incident.rootCause = rootCause;
  if (status !== undefined) {
    if (!INCIDENT_STATUSES.includes(status)) {
      throw new ApiError(400, 'Invalid incident status');
    }
    incident.status = status;
  }

  if (status !== undefined && status !== previousStatus) {
    incident.timeline.push({
      status,
      message: updateMessage?.trim() || `Status transitioned from ${previousStatus} to ${status}.`,
      author: author || incident.assignee || 'On-Call Engineer',
    });
  }

  await incident.save();
  await syncServiceHealth(incident.service);

  const populated = await Incident.findById(incident._id).populate(POPULATE_SERVICE);
  res.json({ success: true, data: populated });
});

export const addTimelineEntry = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { message, status, author } = req.body;

  if (!message || !message.trim()) {
    throw new ApiError(400, 'Timeline update message is required');
  }

  const incident = await Incident.findById(id);
  if (!incident) {
    throw new ApiError(404, 'Incident not found');
  }

  const nextStatus = status || incident.status;
  if (!INCIDENT_STATUSES.includes(nextStatus)) {
    throw new ApiError(400, 'Invalid status in timeline update');
  }

  const statusChanged = nextStatus !== incident.status;
  incident.status = nextStatus;
  incident.timeline.push({
    status: nextStatus,
    message: message.trim(),
    author: author?.trim() || incident.assignee || 'On-Call Engineer',
  });

  await incident.save();
  if (statusChanged) {
    await syncServiceHealth(incident.service);
  }

  const populated = await Incident.findById(incident._id).populate(POPULATE_SERVICE);
  res.status(201).json({ success: true, data: populated });
});

export const addActionItem = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { text } = req.body;

  if (!text || !text.trim()) {
    throw new ApiError(400, 'Action item text is required');
  }

  const incident = await Incident.findById(id);
  if (!incident) {
    throw new ApiError(404, 'Incident not found');
  }

  incident.actionItems.push({ text: text.trim(), completed: false });
  await incident.save();

  const populated = await Incident.findById(incident._id).populate(POPULATE_SERVICE);
  res.status(201).json({ success: true, data: populated });
});

export const toggleActionItem = asyncHandler(async (req, res) => {
  const { id, itemId } = req.params;

  const incident = await Incident.findById(id);
  if (!incident) {
    throw new ApiError(404, 'Incident not found');
  }

  const item = incident.actionItems.id(itemId);
  if (!item) {
    throw new ApiError(404, 'Action item not found');
  }

  item.completed = !item.completed;
  await incident.save();

  const populated = await Incident.findById(incident._id).populate(POPULATE_SERVICE);
  res.json({ success: true, data: populated });
});

export const deleteIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new ApiError(404, 'Incident not found');
  }

  const serviceId = incident.service;
  await incident.deleteOne();
  await syncServiceHealth(serviceId);

  res.json({ success: true, message: `Incident ${incident.incidentKey} deleted` });
});
