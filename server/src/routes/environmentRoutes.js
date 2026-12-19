import { Router } from 'express';
import {
  getEnvironments,
  getCompareEnvironments,
  putEnvironmentConfig,
  removeEnvironmentConfig,
} from '../controllers/environmentController.js';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { validate, validateObjectId } from '../middleware/validate.js';
import { upsertEnvConfigSchema } from '../validators/environmentValidators.js';

const router = Router();

router.use(authenticate);
router.get('/', getEnvironments);
router.get('/compare', getCompareEnvironments);
router.put('/', requireRoles('Admin', 'Developer'), validate(upsertEnvConfigSchema), putEnvironmentConfig);
router.delete('/:projectId/:configId', requireRoles('Admin', 'Developer'), validateObjectId('projectId', 'configId'), removeEnvironmentConfig);

export default router;
