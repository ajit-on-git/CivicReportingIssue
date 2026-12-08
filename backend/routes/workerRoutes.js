import express from 'express';
import {
  getWorkerTasks,
  startWorkerTask,
  resolveWorkerTask,
} from '../controllers/workerController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { uploadSingleImage } from '../middleware/uploadMiddleware.js';

const router = express.Router();

router.use(protect, authorizeRoles('worker'));

router.get('/tasks', getWorkerTasks);
router.patch('/tasks/:id/start', startWorkerTask);
router.patch('/tasks/:id/resolve', uploadSingleImage('resolutionImage'), resolveWorkerTask);

export default router;
