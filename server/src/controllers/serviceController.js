import { Incident } from '../models/Incident.js';
import { Service } from '../models/Service.js';
import { ApiError, asyncHandler } from '../middleware/errorHandler.js';

export const listServices = asyncHandler(async (req, res) => {
  const [services, openCounts] = await Promise.all([
    Service.find().sort({ tier: 1, name: 1 }).lean(),
    Incident.aggregate([
      { $match: { status: { $ne: 'Resolved' } } },
      { $group: { _id: '$service', count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map(openCounts.map((item) => [String(item._id), item.count]));
  const enriched = services.map((service) => ({
    ...service,
    openIncidentCount: countMap.get(String(service._id)) || 0,
  }));

  res.json({ success: true, data: enriched });
});

export const createService = asyncHandler(async (req, res) => {
  const { name, ownerTeam, tier, status, endpointUrl, description } = req.body;

  const service = await Service.create({
    name,
    ownerTeam,
    tier,
    status,
    endpointUrl,
    description,
  });

  res.status(201).json({
    success: true,
    data: { ...service.toObject(), openIncidentCount: 0 },
  });
});

export const updateService = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const allowedFields = ['name', 'ownerTeam', 'tier', 'status', 'endpointUrl', 'description'];
  const updates = {};

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  }

  const service = await Service.findById(id);
  if (!service) {
    throw new ApiError(404, 'Service not found');
  }

  Object.assign(service, updates);
  await service.save();

  const openIncidentCount = await Incident.countDocuments({
    service: service._id,
    status: { $ne: 'Resolved' },
  });

  res.json({
    success: true,
    data: { ...service.toObject(), openIncidentCount },
  });
});

export const deleteService = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const force = req.query.force === 'true';

  const service = await Service.findById(id);
  if (!service) {
    throw new ApiError(404, 'Service not found');
  }

  const linkedIncidents = await Incident.countDocuments({ service: id });
  if (linkedIncidents > 0 && !force) {
    throw new ApiError(
      409,
      `Cannot delete "${service.name}" because ${linkedIncidents} incident(s) reference it. Resolve/remove them or pass ?force=true.`
    );
  }

  if (linkedIncidents > 0 && force) {
    await Incident.deleteMany({ service: id });
  }

  await service.deleteOne();
  res.json({ success: true, message: `Service "${service.name}" deleted` });
});
