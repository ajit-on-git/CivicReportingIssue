import express from 'express';
import {
  getAdminDashboard,
  getWorkers,
  createWorker,
  getDepartments,
  createDepartment,
  getAnalytics,
  getAdminFeedback,
} from '../controllers/adminController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

router.use(protect, authorizeRoles('admin'));

router.get('/dashboard', getAdminDashboard);
router.get('/workers', getWorkers);
router.post('/workers', createWorker);
router.get('/departments', getDepartments);
router.post('/departments', createDepartment);
router.get('/analytics', getAnalytics);
router.get('/feedback', getAdminFeedback);

export default router;
