import { Router } from 'express';
import {
  getDeployments,
  getDeployment,
  postDeployment,
  postTransitionDeployment,
  patchDeployment,
  postDeploymentLog,
  removeDeployment,
} from '../controllers/deploymentController.js';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { validate, validateObjectId } from '../middleware/validate.js';
import {
  createDeploymentSchema,
  transitionDeploymentSchema,
  updateDeploymentMetadataSchema,
  appendDeploymentLogSchema,
} from '../validators/deploymentValidators.js';

const router = Router();

router.use(authenticate);
router.get('/', getDeployments);
router.post('/', requireRoles('Admin', 'Developer'), validate(createDeploymentSchema), postDeployment);
router.get('/:id', validateObjectId('id'), getDeployment);
router.post('/:id/transition', requireRoles('Admin', 'Developer'), validateObjectId('id'), validate(transitionDeploymentSchema), postTransitionDeployment);
router.patch('/:id', requireRoles('Admin', 'Developer'), validateObjectId('id'), validate(updateDeploymentMetadataSchema), patchDeployment);
router.post('/:id/logs', requireRoles('Admin', 'Developer'), validateObjectId('id'), validate(appendDeploymentLogSchema), postDeploymentLog);
router.delete('/:id', requireRoles('Admin', 'Developer'), validateObjectId('id'), removeDeployment);

export default router;
