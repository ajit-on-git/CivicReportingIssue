import express from 'express';
import {
  submitFeedback,
  getFeedbackByComplaint,
} from '../controllers/feedbackController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

router.post('/', protect, authorizeRoles('citizen'), submitFeedback);
router.get('/:complaintId', protect, getFeedbackByComplaint);

export default router;
