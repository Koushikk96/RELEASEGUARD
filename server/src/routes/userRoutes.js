import { Router } from 'express';
import {
  getUsers,
  getAssignableUsers,
  patchUserRole,
  patchUserStatus,
} from '../controllers/userController.js';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { validate, validateObjectId } from '../middleware/validate.js';
import { updateUserRoleSchema, updateUserStatusSchema } from '../validators/authValidators.js';

const router = Router();

router.use(authenticate);
router.get('/assignable', getAssignableUsers);
router.get('/', requireRoles('Admin'), getUsers);
router.patch('/:id/role', requireRoles('Admin'), validateObjectId('id'), validate(updateUserRoleSchema), patchUserRole);
router.patch('/:id/status', requireRoles('Admin'), validateObjectId('id'), validate(updateUserStatusSchema), patchUserStatus);

export default router;
