import dbAdapter from '../services/dbAdapter.js';
import { AppError } from '../middleware/errorMiddleware.js';

export async function submitFeedback(req, res, next) {
  try {
    const { complaintId, rating, comment } = req.body || {};
    if (!complaintId) {
      return next(new AppError('Complaint identifier is required.', 400));
    }

    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return next(new AppError('Rating must be a whole number between 1 and 5.', 400));
    }

    const complaint = await dbAdapter.findComplaintById(complaintId);
    if (!complaint) {
      return next(new AppError('Complaint not found.', 404));
    }

    const reporterId = String(complaint.reportedBy?._id || complaint.reportedBy || '');
    if (reporterId !== String(req.user._id)) {
      return next(new AppError('You can only submit feedback for your own complaints.', 403));
    }

    if (complaint.status !== 'resolved') {
      return next(
        new AppError('Feedback can only be submitted once the complaint is resolved.', 400)
      );
    }

    const feedback = await dbAdapter.createFeedback({
      complaint: complaint._id,
      citizen: req.user._id,
      rating: numericRating,
      comment: String(comment || '').trim(),
    });

    res.status(201).json({
      success: true,
      message: 'Thank you for your feedback.',
      data: { feedback },
    });
  } catch (err) {
    next(err);
  }
}

export async function getFeedbackByComplaint(req, res, next) {
  try {
    const complaint = await dbAdapter.findComplaintById(req.params.complaintId);
    if (!complaint) {
      return next(new AppError('Complaint not found.', 404));
    }

    const reporterId = String(complaint.reportedBy?._id || complaint.reportedBy || '');
    const workerId = String(complaint.assignedWorker?._id || complaint.assignedWorker || '');

    if (req.user.role === 'citizen' && reporterId !== String(req.user._id)) {
      return next(new AppError('Access denied.', 403));
    }
    if (req.user.role === 'worker' && workerId !== String(req.user._id)) {
      return next(new AppError('Access denied.', 403));
    }

    const feedback = await dbAdapter.findFeedbackByComplaint(complaint._id);
    res.json({
      success: true,
      message: 'Feedback retrieved.',
      data: { feedback },
    });
  } catch (err) {
    next(err);
  }
}
