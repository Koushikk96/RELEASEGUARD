import { Router } from 'express';
import {
  getRollbackPreview,
  postSimulateRollback,
  getRollbackHistory,
} from '../controllers/rollbackController.js';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { simulateRollbackSchema } from '../validators/rollbackValidators.js';

const router = Router();

router.use(authenticate);
router.get('/history', getRollbackHistory);
router.get('/preview', getRollbackPreview);
router.post('/simulate', requireRoles('Admin', 'Developer'), validate(simulateRollbackSchema), postSimulateRollback);

export default router;
