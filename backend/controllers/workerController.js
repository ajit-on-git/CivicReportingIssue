import dbAdapter from '../services/dbAdapter.js';
import { uploadImageBuffer } from '../config/cloudinary.js';
import { createTimelineEntry } from '../services/complaintService.js';
import { notifyComplaintStatusChange } from '../services/notificationService.js';
import { AppError } from '../middleware/errorMiddleware.js';

export async function getWorkerTasks(req, res, next) {
  try {
    const { status, search, page, limit } = req.query;
    const result = await dbAdapter.listComplaints({
      assignedWorker: req.user._id,
      status,
      search,
      page,
      limit,
    });

    // Also compute real task counts strictly for this worker
    const allWorkerTasks = await dbAdapter.listComplaints({
      assignedWorker: req.user._id,
      page: 1,
      limit: 100,
    });

    const summary = {
      total: allWorkerTasks.pagination.total,
      assigned: allWorkerTasks.items.filter((t) => t.status === 'assigned').length,
      in_progress: allWorkerTasks.items.filter((t) => t.status === 'in_progress').length,
      resolved: allWorkerTasks.items.filter((t) => t.status === 'resolved').length,
    };

    res.json({
      success: true,
      message: 'Assigned field tasks retrieved.',
      data: {
        ...result,
        summary,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function startWorkerTask(req, res, next) {
  try {
    const complaint = await dbAdapter.findComplaintById(req.params.id);
    if (!complaint) {
      return next(new AppError('Assigned task not found.', 404));
    }

    const assignedWorkerId = String(complaint.assignedWorker?._id || complaint.assignedWorker || '');
    if (assignedWorkerId !== String(req.user._id)) {
      return next(new AppError('You are not assigned to this complaint.', 403));
    }

    if (complaint.status !== 'assigned') {
      return next(
        new AppError(`Cannot start work on a complaint with status "${complaint.status}".`, 400)
      );
    }

    const remarks =
      String(req.body?.remarks || '').trim() || 'Field worker arrived on site and began repair work.';

    const timelineEntry = createTimelineEntry({
      previousStatus: 'assigned',
      newStatus: 'in_progress',
      user: req.user,
      remarks,
    });

    const updated = await dbAdapter.updateComplaint(
      complaint._id,
      { status: 'in_progress' },
      timelineEntry
    );

    notifyComplaintStatusChange({
      complaint: updated,
      complaintId: updated.complaintId,
      previousStatus: 'assigned',
      newStatus: 'in_progress',
      actorName: req.user.name,
      remarks,
    }).catch(() => {});

    res.json({
      success: true,
      message: `Task ${updated.complaintId} is now in progress.`,
      data: { complaint: updated },
    });
  } catch (err) {
    next(err);
  }
}

export async function resolveWorkerTask(req, res, next) {
  try {
    const complaint = await dbAdapter.findComplaintById(req.params.id);
    if (!complaint) {
      return next(new AppError('Assigned task not found.', 404));
    }

    const assignedWorkerId = String(complaint.assignedWorker?._id || complaint.assignedWorker || '');
    if (assignedWorkerId !== String(req.user._id)) {
      return next(new AppError('You are not assigned to this complaint.', 403));
    }

    if (complaint.status !== 'in_progress') {
      return next(
        new AppError(
          'Task must be in progress before it can be marked as resolved.',
          400
        )
      );
    }

    const resolutionNotes = String(req.body?.resolutionNotes || '').trim();
    if (resolutionNotes.length < 10) {
      return next(
        new AppError('Please provide resolution notes (at least 10 characters).', 400)
      );
    }

    let resolutionImageUrl = '';
    if (req.file) {
      resolutionImageUrl = await uploadImageBuffer(
        req.file.buffer,
        req.file.mimetype,
        'civicconnect/resolutions'
      );
    }

    const now = new Date().toISOString();
    const timelineEntry = createTimelineEntry({
      previousStatus: 'in_progress',
      newStatus: 'resolved',
      user: req.user,
      remarks: resolutionNotes,
    });

    const updated = await dbAdapter.updateComplaint(
      complaint._id,
      {
        status: 'resolved',
        resolutionNotes,
        resolutionImage: resolutionImageUrl || complaint.resolutionImage || '',
        resolvedAt: now,
      },
      timelineEntry
    );

    notifyComplaintStatusChange({
      complaint: updated,
      complaintId: updated.complaintId,
      previousStatus: 'in_progress',
      newStatus: 'resolved',
      actorName: req.user.name,
      remarks: resolutionNotes,
    }).catch(() => {});

    res.json({
      success: true,
      message: `Task ${updated.complaintId} marked as resolved.`,
      data: { complaint: updated },
    });
  } catch (err) {
    next(err);
  }
}
