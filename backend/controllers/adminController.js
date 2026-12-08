import dbAdapter from '../services/dbAdapter.js';
import { ISSUE_CATEGORIES } from '../models/Department.js';
import {
  notifySlaEscalation,
  notifyWorkerAccountCreated,
} from '../services/notificationService.js';
import { AppError } from '../middleware/errorMiddleware.js';

let lastEscalationCheckMs = 0;
async function maybeRunSlaEscalation() {
  const now = Date.now();
  if (now - lastEscalationCheckMs < 2 * 60 * 1000) return;
  lastEscalationCheckMs = now;
  try {
    const escalated = await dbAdapter.runSlaEscalationPass();
    for (const c of escalated) {
      notifySlaEscalation(c).catch(() => {});
    }
  } catch {
    // Non-blocking SLA check
  }
}

export async function getAdminDashboard(_req, res, next) {
  try {
    await maybeRunSlaEscalation();
    const [analytics, recentComplaints] = await Promise.all([
      dbAdapter.getAnalyticsSummary(),
      dbAdapter.listComplaints({ page: 1, limit: 8 }),
    ]);

    res.json({
      success: true,
      message: 'Admin dashboard overview retrieved.',
      data: {
        ...analytics,
        recentComplaints: recentComplaints.items,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getWorkers(req, res, next) {
  try {
    const { departmentId } = req.query;
    const workers = await dbAdapter.listWorkers(departmentId || null);
    res.json({
      success: true,
      message: 'Field workers retrieved successfully.',
      data: { workers },
    });
  } catch (err) {
    next(err);
  }
}

export async function createWorker(req, res, next) {
  try {
    const { name, email, password, phone, departmentId } = req.body || {};

    if (!name || String(name).trim().length < 2) {
      return next(new AppError('Worker name must be at least 2 characters.', 400));
    }
    if (!email || !/^\S+@\S+\.\S+$/.test(String(email).trim())) {
      return next(new AppError('Please provide a valid worker email address.', 400));
    }
    if (!password || String(password).length < 8) {
      return next(new AppError('Initial password must be at least 8 characters.', 400));
    }
    if (!departmentId) {
      return next(new AppError('Please assign the field worker to a department.', 400));
    }

    const dept = await dbAdapter.findDepartmentById(departmentId);
    if (!dept) {
      return next(new AppError('Selected department not found.', 404));
    }

    const existing = await dbAdapter.findUserByEmail(email);
    if (existing) {
      return next(new AppError('An account with this email already exists.', 409));
    }

    const worker = await dbAdapter.createUser({
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      password: String(password),
      phone: String(phone || '').trim(),
      role: 'worker',
      department: dept._id,
    });

    notifyWorkerAccountCreated({
      worker,
      departmentName: dept.name,
    }).catch(() => {});

    res.status(201).json({
      success: true,
      message: `Field worker ${worker.name} created successfully.`,
      data: { worker },
    });
  } catch (err) {
    next(err);
  }
}

export async function getDepartments(_req, res, next) {
  try {
    const departments = await dbAdapter.listDepartments();
    res.json({
      success: true,
      message: 'Municipal departments retrieved successfully.',
      data: { departments, availableCategories: ISSUE_CATEGORIES },
    });
  } catch (err) {
    next(err);
  }
}

export async function createDepartment(req, res, next) {
  try {
    const { name, description, categories } = req.body || {};

    if (!name || String(name).trim().length < 3) {
      return next(new AppError('Department name must be at least 3 characters.', 400));
    }
    if (!description || String(description).trim().length < 10) {
      return next(new AppError('Department description must be at least 10 characters.', 400));
    }

    const safeCategories = Array.isArray(categories)
      ? categories.filter((c) => ISSUE_CATEGORIES.includes(c))
      : [];

    const department = await dbAdapter.createDepartment({
      name: String(name).trim(),
      description: String(description).trim(),
      categories: safeCategories,
    });

    res.status(201).json({
      success: true,
      message: `Department "${department.name}" created successfully.`,
      data: { department },
    });
  } catch (err) {
    next(err);
  }
}

export async function getAnalytics(_req, res, next) {
  try {
    await maybeRunSlaEscalation();
    const analytics = await dbAdapter.getAnalyticsSummary();
    res.json({
      success: true,
      message: 'Analytics retrieved successfully.',
      data: analytics,
    });
  } catch (err) {
    next(err);
  }
}

export async function getAdminFeedback(_req, res, next) {
  try {
    const feedbacks = await dbAdapter.listAllFeedback();
    res.json({
      success: true,
      message: 'Citizen feedback records retrieved.',
      data: { feedbacks },
    });
  } catch (err) {
    next(err);
  }
}
