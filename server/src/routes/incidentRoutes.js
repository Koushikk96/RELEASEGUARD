import { Router } from 'express';
import {
  getIncidents,
  getIncident,
  postIncident,
  patchIncident,
  removeIncident,
} from '../controllers/incidentController.js';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { validate, validateObjectId } from '../middleware/validate.js';
import { createIncidentSchema, updateIncidentSchema } from '../validators/incidentValidators.js';

const router = Router();

router.use(authenticate);
router.get('/', getIncidents);
router.post('/', requireRoles('Admin', 'Developer'), validate(createIncidentSchema), postIncident);
router.get('/:id', validateObjectId('id'), getIncident);
router.patch('/:id', requireRoles('Admin', 'Developer'), validateObjectId('id'), validate(updateIncidentSchema), patchIncident);
router.delete('/:id', requireRoles('Admin', 'Developer'), validateObjectId('id'), removeIncident);

export default router;
