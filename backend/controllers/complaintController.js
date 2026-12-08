import dbAdapter from '../services/dbAdapter.js';
import { uploadImageBuffer } from '../config/cloudinary.js';
import generateComplaintId from '../utils/generateComplaintId.js';
import {
  canTransitionStatus,
  isValidCategory,
  isValidPriority,
  isValidStatus,
  parseGeoCoordinates,
  computeSlaDueAt,
  createTimelineEntry,
} from '../services/complaintService.js';
import {
  notifyComplaintStatusChange,
  notifyUpvoteMilestone,
} from '../services/notificationService.js';
import { AppError } from '../middleware/errorMiddleware.js';

function csvSafeCell(value) {
  let str = String(value ?? '').replace(/\r?\n/g, ' ').trim();
  // Neutralize spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function stripPrivateReporterFields(complaint) {
  return {
    _id: complaint._id,
    complaintId: complaint.complaintId,
    title: complaint.title,
    description: complaint.description,
    category: complaint.category,
    image: complaint.image,
    location: complaint.location,
    address: complaint.address,
    status: complaint.status,
    priority: complaint.priority,
    department: complaint.department ? { _id: complaint.department._id, name: complaint.department.name } : null,
    resolutionImage: complaint.resolutionImage,
    resolvedAt: complaint.resolvedAt,
    upvoteCount: complaint.upvoteCount || 0,
    hasUpvoted: Boolean(complaint.hasUpvoted),
    slaDueAt: complaint.slaDueAt,
    slaHours: complaint.slaHours,
    isOverdue: Boolean(complaint.isOverdue),
    escalated: Boolean(complaint.escalated),
    createdAt: complaint.createdAt,
    updatedAt: complaint.updatedAt,
  };
}

export async function getPublicOverview(_req, res, next) {
  try {
    const [analytics, recent] = await Promise.all([
      dbAdapter.getAnalyticsSummary(),
      dbAdapter.listComplaints({ page: 1, limit: 24 }),
    ]);

    res.json({
      success: true,
      message: 'Public civic overview retrieved.',
      data: {
        counts: analytics.counts,
        averageResolutionHours: analytics.averageResolutionHours,
        averageRating: analytics.averageRating,
        departmentsCount: analytics.departmentsCount,
        complaints: recent.items.map(stripPrivateReporterFields),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function createComplaint(req, res, next) {
  try {
    const { title, description, category, longitude, latitude, address } = req.body || {};

    if (!title || String(title).trim().length < 5) {
      return next(new AppError('Issue title must be at least 5 characters.', 400));
    }
    if (!description || String(description).trim().length < 10) {
      return next(new AppError('Issue description must be at least 10 characters.', 400));
    }
    if (!isValidCategory(category)) {
      return next(new AppError('Please select a valid civic issue category.', 400));
    }

    const coordinates = parseGeoCoordinates(longitude, latitude);
    if (!coordinates) {
      return next(
        new AppError('Valid location coordinates (longitude and latitude) are required.', 400)
      );
    }

    let imageUrl = '';
    if (req.file) {
      imageUrl = await uploadImageBuffer(
        req.file.buffer,
        req.file.mimetype,
        'civicconnect/complaints'
      );
    }

    const suggestedDepartment = await dbAdapter.findDepartmentForCategory(category);
    const complaintId = generateComplaintId();

    const complaint = await dbAdapter.createComplaint({
      complaintId,
      title: String(title).trim(),
      description: String(description).trim(),
      category,
      image: imageUrl,
      location: {
        type: 'Point',
        coordinates, // GeoJSON: [longitude, latitude]
      },
      address: String(address || '').trim(),
      status: 'pending',
      priority: 'medium',
      rejectionReason: '',
      reportedBy: req.user._id,
      department: suggestedDepartment ? suggestedDepartment._id : null,
      assignedWorker: null,
      resolutionImage: '',
      resolutionNotes: '',
      resolvedAt: null,
      timeline: [
        createTimelineEntry({
          previousStatus: null,
          newStatus: 'pending',
          user: req.user,
          remarks: 'Complaint registered by citizen.',
        }),
      ],
    });

    notifyComplaintStatusChange({
      complaint,
      complaintId: complaint.complaintId,
      previousStatus: null,
      newStatus: 'pending',
      actorName: req.user.name,
    }).catch(() => {});

    res.status(201).json({
      success: true,
      message: `Complaint ${complaint.complaintId} submitted successfully.`,
      data: { complaint },
    });
  } catch (err) {
    next(err);
  }
}

export async function getAllComplaints(req, res, next) {
  try {
    const { status, category, priority, department, search, sortBy, overdueOnly, page, limit } =
      req.query;
    const result = await dbAdapter.listComplaints({
      status,
      category,
      priority,
      department,
      search,
      sortBy,
      overdueOnly,
      currentUserId: req.user._id,
      page,
      limit,
    });

    res.json({
      success: true,
      message: 'Complaints retrieved successfully.',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function exportComplaintsCsv(req, res, next) {
  try {
    const { status, category, priority, department, search, sortBy, overdueOnly } = req.query;
    const result = await dbAdapter.listComplaints({
      status,
      category,
      priority,
      department,
      search,
      sortBy,
      overdueOnly,
      page: 1,
      limit: 200,
    });

    const headers = [
      'Complaint ID',
      'Title',
      'Category',
      'Status',
      'Priority',
      'Upvotes',
      'SLA Due (ISO)',
      'Overdue',
      'Department',
      'Assigned Worker',
      'Reporter',
      'Address',
      'Created At',
      'Resolved At',
    ];

    const rows = result.items.map((c) => [
      csvSafeCell(c.complaintId),
      csvSafeCell(c.title),
      csvSafeCell(c.category),
      csvSafeCell(c.status),
      csvSafeCell(c.priority),
      csvSafeCell(c.upvoteCount || 0),
      csvSafeCell(c.slaDueAt || ''),
      csvSafeCell(c.isOverdue ? 'Yes' : 'No'),
      csvSafeCell(c.department?.name || 'Unassigned'),
      csvSafeCell(c.assignedWorker?.name || 'Unassigned'),
      csvSafeCell(c.reportedBy?.name || 'Citizen'),
      csvSafeCell(c.address || ''),
      csvSafeCell(c.createdAt || ''),
      csvSafeCell(c.resolvedAt || ''),
    ]);

    const csvContent = [headers.map(csvSafeCell).join(','), ...rows.map((r) => r.join(','))].join(
      '\r\n'
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="civicconnect-complaints-${new Date().toISOString().slice(0, 10)}.csv"`
    );
    res.send(csvContent);
  } catch (err) {
    next(err);
  }
}

export async function getMyComplaints(req, res, next) {
  try {
    const { status, category, search, page, limit } = req.query;
    const result = await dbAdapter.listComplaints({
      reportedBy: req.user._id,
      currentUserId: req.user._id,
      status,
      category,
      search,
      page,
      limit,
    });

    res.json({
      success: true,
      message: 'Your reported complaints retrieved successfully.',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function getNearbyComplaints(req, res, next) {
  try {
    const { lng, lat, radius, status, category, openOnly } = req.query;
    const coordinates = parseGeoCoordinates(lng, lat);
    if (!coordinates) {
      return next(new AppError('Valid lng and lat query parameters are required.', 400));
    }

    const filter = {
      lng: coordinates[0],
      lat: coordinates[1],
      radiusMeters: Number(radius) || 5000,
      status,
      category,
      openOnly,
      currentUserId: req.user._id,
    };

    if (req.user.role === 'worker') {
      filter.assignedWorker = req.user._id;
    }

    const items = await dbAdapter.findNearbyComplaints(filter);
    const dataItems =
      req.user.role === 'citizen'
        ? items.map((item) =>
            String(item.reportedBy?._id || item.reportedBy) === String(req.user._id)
              ? item
              : { ...stripPrivateReporterFields(item), distanceMeters: item.distanceMeters }
          )
        : items;

    res.json({
      success: true,
      message: 'Nearby complaints retrieved successfully.',
      data: { complaints: dataItems },
    });
  } catch (err) {
    next(err);
  }
}

export async function toggleUpvote(req, res, next) {
  try {
    const existing = await dbAdapter.findComplaintById(req.params.id, req.user._id);
    if (!existing) {
      return next(new AppError('Complaint not found.', 404));
    }
    if (existing.status === 'rejected' || existing.status === 'resolved') {
      return next(
        new AppError('Only open civic complaints can receive citizen endorsements.', 400)
      );
    }

    const result = await dbAdapter.toggleComplaintUpvote(existing._id, req.user._id);
    if (!result) {
      return next(new AppError('Complaint not found.', 404));
    }

    if (result.upvoted) {
      notifyUpvoteMilestone(result.complaint, req.user.name).catch(() => {});
    }

    const reporterId = String(result.complaint.reportedBy?._id || result.complaint.reportedBy || '');
    const safeComplaint =
      reporterId === String(req.user._id)
        ? result.complaint
        : stripPrivateReporterFields(result.complaint);

    res.json({
      success: true,
      message: result.upvoted
        ? `Endorsed complaint ${result.complaint.complaintId}.`
        : `Removed endorsement from ${result.complaint.complaintId}.`,
      data: {
        upvoted: result.upvoted,
        upvoteCount: result.complaint.upvoteCount,
        complaint: safeComplaint,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getComplaintById(req, res, next) {
  try {
    const complaint = await dbAdapter.findComplaintById(req.params.id, req.user._id);
    if (!complaint) {
      return next(new AppError('Complaint not found.', 404));
    }

    // Strict ownership and assignment verification
    const reporterId = String(complaint.reportedBy?._id || complaint.reportedBy || '');
    const workerId = String(complaint.assignedWorker?._id || complaint.assignedWorker || '');

    if (req.user.role === 'citizen' && reporterId !== String(req.user._id)) {
      return next(new AppError('You are only permitted to view your own complaints.', 403));
    }
    if (req.user.role === 'worker' && workerId !== String(req.user._id)) {
      return next(new AppError('You can only access complaints assigned to you.', 403));
    }

    res.json({
      success: true,
      message: 'Complaint details retrieved.',
      data: { complaint },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateComplaintStatus(req, res, next) {
  try {
    const complaint = await dbAdapter.findComplaintById(req.params.id);
    if (!complaint) {
      return next(new AppError('Complaint not found.', 404));
    }

    const { status, remarks, rejectionReason, priority } = req.body || {};

    if (!isValidStatus(status)) {
      return next(new AppError('Invalid complaint status supplied.', 400));
    }

    // Admins use this route to verify or reject complaints (or adjust priority)
    if (!['verified', 'rejected'].includes(status)) {
      return next(
        new AppError(
          'Use the assign endpoint to dispatch workers, and worker task endpoints for work progress.',
          400
        )
      );
    }

    if (!canTransitionStatus(complaint.status, status)) {
      return next(
        new AppError(
          `Cannot change complaint status from "${complaint.status}" to "${status}".`,
          400
        )
      );
    }

    if (status === 'rejected' && (!rejectionReason || String(rejectionReason).trim().length < 5)) {
      return next(
        new AppError('A clear rejection reason (at least 5 characters) is required.', 400)
      );
    }

    const updates = {
      status,
    };

    if (priority && isValidPriority(priority)) {
      updates.priority = priority;
      updates.slaDueAt = computeSlaDueAt(complaint.createdAt, priority);
    }
    if (status === 'rejected') {
      updates.rejectionReason = String(rejectionReason).trim();
    }

    const timelineEntry = createTimelineEntry({
      previousStatus: complaint.status,
      newStatus: status,
      user: req.user,
      remarks:
        status === 'rejected'
          ? `Rejected: ${String(rejectionReason).trim()}`
          : String(remarks || 'Complaint verified by municipal administration.').trim(),
    });

    const updated = await dbAdapter.updateComplaint(complaint._id, updates, timelineEntry);
    notifyComplaintStatusChange({
      complaint: updated,
      complaintId: updated.complaintId,
      previousStatus: complaint.status,
      newStatus: status,
      actorName: req.user.name,
      remarks: timelineEntry.remarks,
    }).catch(() => {});

    res.json({
      success: true,
      message: `Complaint ${updated.complaintId} marked as ${status}.`,
      data: { complaint: updated },
    });
  } catch (err) {
    next(err);
  }
}

export async function assignComplaint(req, res, next) {
  try {
    const complaint = await dbAdapter.findComplaintById(req.params.id);
    if (!complaint) {
      return next(new AppError('Complaint not found.', 404));
    }

    const { departmentId, workerId, priority, remarks } = req.body || {};

    if (!departmentId || !workerId) {
      return next(new AppError('Both department and field worker must be selected.', 400));
    }

    if (!['verified', 'assigned'].includes(complaint.status)) {
      return next(
        new AppError(
          'Complaint must be verified before assigning a department and field worker.',
          400
        )
      );
    }

    const [department, worker] = await Promise.all([
      dbAdapter.findDepartmentById(departmentId),
      dbAdapter.findUserById(workerId),
    ]);

    if (!department) {
      return next(new AppError('Selected department does not exist.', 404));
    }
    if (!worker || worker.role !== 'worker') {
      return next(new AppError('Selected user is not a valid field worker.', 400));
    }

    const updates = {
      department: department._id,
      assignedWorker: worker._id,
      status: 'assigned',
    };
    if (priority && isValidPriority(priority)) {
      updates.priority = priority;
      updates.slaDueAt = computeSlaDueAt(complaint.createdAt, priority);
    }

    const timelineEntry = createTimelineEntry({
      previousStatus: complaint.status,
      newStatus: 'assigned',
      user: req.user,
      remarks:
        String(remarks || '').trim() ||
        `Assigned to ${worker.name} (${department.name}).`,
    });

    const updated = await dbAdapter.updateComplaint(complaint._id, updates, timelineEntry);
    notifyComplaintStatusChange({
      complaint: updated,
      complaintId: updated.complaintId,
      previousStatus: complaint.status,
      newStatus: 'assigned',
      actorName: req.user.name,
      remarks: timelineEntry.remarks,
    }).catch(() => {});

    res.json({
      success: true,
      message: `Complaint ${updated.complaintId} assigned to ${worker.name}.`,
      data: { complaint: updated },
    });
  } catch (err) {
    next(err);
  }
}
