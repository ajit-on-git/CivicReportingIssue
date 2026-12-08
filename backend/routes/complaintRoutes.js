import express from 'express';
import {
  getPublicOverview,
  createComplaint,
  getAllComplaints,
  getMyComplaints,
  getNearbyComplaints,
  getComplaintById,
  updateComplaintStatus,
  assignComplaint,
  toggleUpvote,
  exportComplaintsCsv,
} from '../controllers/complaintController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { uploadSingleImage } from '../middleware/uploadMiddleware.js';

const router = express.Router();

// Public sanitized civic overview for landing page & live city issue map
router.get('/public', getPublicOverview);

// Citizen own complaints
router.get('/my', protect, authorizeRoles('citizen'), getMyComplaints);

// Nearby geospatial query (authenticated users)
router.get('/nearby', protect, getNearbyComplaints);

// Export filtered complaints as CSV (admin only)
router.get('/export/csv', protect, authorizeRoles('admin'), exportComplaintsCsv);

// Submit new complaint (citizens)
router.post(
  '/',
  protect,
  authorizeRoles('citizen'),
  uploadSingleImage('image'),
  createComplaint
);

// List all complaints (admin only)
router.get('/', protect, authorizeRoles('admin'), getAllComplaints);

// Citizen upvote ("Me Too") on an open civic complaint
router.post('/:id/upvote', protect, authorizeRoles('citizen'), toggleUpvote);

// Individual complaint detail (ownership/assignment enforced in controller)
router.get('/:id', protect, getComplaintById);

// Verify or reject complaint (admin only)
router.patch('/:id/status', protect, authorizeRoles('admin'), updateComplaintStatus);

// Assign department and field worker (admin only)
router.post('/:id/assign', protect, authorizeRoles('admin'), assignComplaint);

export default router;
