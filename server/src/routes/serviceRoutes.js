import { Router } from 'express';
import {
  createService,
  deleteService,
  listServices,
  updateService,
} from '../controllers/serviceController.js';

const router = Router();

router.route('/').get(listServices).post(createService);
router.route('/:id').patch(updateService).delete(deleteService);

export default router;
