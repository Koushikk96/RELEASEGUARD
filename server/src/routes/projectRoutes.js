import { Router } from 'express';
import {
  getProjects,
  getProject,
  postProject,
  patchProject,
  removeProject,
  postProjectMember,
  deleteProjectMember,
} from '../controllers/projectController.js';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { validate, validateObjectId } from '../middleware/validate.js';
import {
  createProjectSchema,
  updateProjectSchema,
  addProjectMemberSchema,
} from '../validators/projectValidators.js';

const router = Router();

router.use(authenticate);
router.get('/', getProjects);
router.post('/', requireRoles('Admin', 'Developer'), validate(createProjectSchema), postProject);
router.get('/:id', validateObjectId('id'), getProject);
router.patch('/:id', requireRoles('Admin', 'Developer'), validateObjectId('id'), validate(updateProjectSchema), patchProject);
router.delete('/:id', requireRoles('Admin', 'Developer'), validateObjectId('id'), removeProject);
router.post('/:id/members', requireRoles('Admin', 'Developer'), validateObjectId('id'), validate(addProjectMemberSchema), postProjectMember);
router.delete('/:id/members/:userId', requireRoles('Admin', 'Developer'), validateObjectId('id', 'userId'), deleteProjectMember);

export default router;
