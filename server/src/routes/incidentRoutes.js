import { Router } from 'express';
import {
  addActionItem,
  addTimelineEntry,
  createIncident,
  deleteIncident,
  getIncidentById,
  getIncidentStats,
  listIncidents,
  toggleActionItem,
  updateIncident,
} from '../controllers/incidentController.js';

const router = Router();

router.get('/stats', getIncidentStats);
router.route('/').get(listIncidents).post(createIncident);
router.route('/:id').get(getIncidentById).patch(updateIncident).delete(deleteIncident);
router.post('/:id/timeline', addTimelineEntry);
router.post('/:id/action-items', addActionItem);
router.patch('/:id/action-items/:itemId', toggleActionItem);

export default router;
