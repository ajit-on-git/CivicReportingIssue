import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Department from '../models/Department.js';
import Complaint from '../models/Complaint.js';
import Feedback from '../models/Feedback.js';
import Notification from '../models/Notification.js';
import { isMongoConnected } from '../config/db.js';
import { localStore, generateObjectId } from '../config/localStore.js';
import {
  ACTIVE_COMPLAINT_STATUSES,
  computeSlaDueAt,
  createTimelineEntry,
  enrichComplaintMetadata,
} from './complaintService.js';

function sanitizeUser(user) {
  if (!user) return null;
  const obj = typeof user.toObject === 'function' ? user.toObject() : { ...user };
  delete obj.password;
  return obj;
}

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function haversineMeters(lng1, lat1, lng2, lat2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function populateLocalUser(user) {
  if (!user) return null;
  const clean = sanitizeUser(user);
  if (clean.department) {
    const dept = localStore
      .getCollection('departments')
      .find((d) => String(d._id) === String(clean.department));
    if (dept) {
      clean.department = { _id: dept._id, name: dept.name, description: dept.description };
    }
  }
  return clean;
}

function populateLocalComplaint(c) {
  if (!c) return null;
  const users = localStore.getCollection('users');
  const departments = localStore.getCollection('departments');
  const feedbacks = localStore.getCollection('feedbacks');

  const reporter = users.find((u) => String(u._id) === String(c.reportedBy));
  const dept = c.department
    ? departments.find((d) => String(d._id) === String(c.department))
    : null;
  const worker = c.assignedWorker
    ? users.find((u) => String(u._id) === String(c.assignedWorker))
    : null;
  const fb = feedbacks.find((f) => String(f.complaint) === String(c._id));

  return {
    ...c,
    reportedBy: reporter
      ? { _id: reporter._id, name: reporter.name, email: reporter.email, phone: reporter.phone }
      : null,
    department: dept
      ? { _id: dept._id, name: dept.name, description: dept.description, categories: dept.categories }
      : null,
    assignedWorker: worker
      ? { _id: worker._id, name: worker.name, email: worker.email, phone: worker.phone }
      : null,
    feedback: fb || null,
  };
}

export const dbAdapter = {
  // ---------------- USERS ----------------
  async countAdmins() {
    if (isMongoConnected()) {
      return User.countDocuments({ role: 'admin' });
    }
    return localStore.getCollection('users').filter((u) => u.role === 'admin').length;
  },

  async findUserByEmail(email, includePassword = false) {
    const normalized = String(email).trim().toLowerCase();
    if (isMongoConnected()) {
      const q = User.findOne({ email: normalized }).populate('department', 'name description');
      if (includePassword) q.select('+password');
      const doc = await q.exec();
      if (!doc) return null;
      return includePassword ? doc.toObject() : sanitizeUser(doc);
    }
    const found = localStore
      .getCollection('users')
      .find((u) => u.email.toLowerCase() === normalized);
    if (!found) return null;
    if (includePassword) return { ...found };
    return populateLocalUser(found);
  },

  async findUserById(id) {
    if (!id) return null;
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await User.findById(id).populate('department', 'name description').exec();
      return sanitizeUser(doc);
    }
    const found = localStore.getCollection('users').find((u) => String(u._id) === String(id));
    return populateLocalUser(found);
  },

  async createUser({ name, email, password, phone = '', address = '', role = 'citizen', department = null }) {
    const normalizedEmail = String(email).trim().toLowerCase();
    if (isMongoConnected()) {
      const doc = await User.create({
        name: String(name).trim(),
        email: normalizedEmail,
        password: String(password),
        phone: String(phone || '').trim(),
        address: String(address || '').trim(),
        role,
        department: department || null,
      });
      const populated = await User.findById(doc._id).populate('department', 'name description').exec();
      return sanitizeUser(populated);
    }

    const users = localStore.getCollection('users');
    if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      const err = new Error('An account with this email address already exists');
      err.statusCode = 409;
      throw err;
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(String(password), salt);
    const now = new Date().toISOString();
    const record = {
      _id: generateObjectId(),
      name: String(name).trim(),
      email: normalizedEmail,
      password: hashedPassword,
      phone: String(phone || '').trim(),
      address: String(address || '').trim(),
      role,
      department: department || null,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    users.push(record);
    localStore.save();
    return populateLocalUser(record);
  },

  async updateUserProfile(userId, updates) {
    const allowed = {};
    if (typeof updates.name === 'string' && updates.name.trim().length >= 2) {
      allowed.name = updates.name.trim();
    }
    if (typeof updates.phone === 'string') {
      allowed.phone = updates.phone.trim();
    }
    if (typeof updates.address === 'string') {
      allowed.address = updates.address.trim();
    }

    if (isMongoConnected()) {
      const doc = await User.findByIdAndUpdate(userId, allowed, {
        returnDocument: 'after',
        runValidators: true,
      })
        .populate('department', 'name description')
        .exec();
      return sanitizeUser(doc);
    }

    const users = localStore.getCollection('users');
    const user = users.find((u) => String(u._id) === String(userId));
    if (!user) return null;
    Object.assign(user, allowed, { updatedAt: new Date().toISOString() });
    localStore.save();
    return populateLocalUser(user);
  },

  async listWorkers(departmentId = null) {
    if (isMongoConnected()) {
      const filter = { role: 'worker' };
      if (departmentId && mongoose.Types.ObjectId.isValid(departmentId)) {
        filter.department = departmentId;
      }
      const workers = await User.find(filter)
        .populate('department', 'name description')
        .sort({ createdAt: -1 })
        .exec();

      const counts = await Complaint.aggregate([
        { $match: { assignedWorker: { $ne: null } } },
        {
          $group: {
            _id: '$assignedWorker',
            totalAssigned: { $sum: 1 },
            activeTasks: {
              $sum: { $cond: [{ $in: ['$status', ['assigned', 'in_progress']] }, 1, 0] },
            },
            resolvedTasks: {
              $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] },
            },
          },
        },
      ]);
      const countMap = new Map(counts.map((c) => [String(c._id), c]));

      return workers.map((w) => {
        const clean = sanitizeUser(w);
        const stats = countMap.get(String(clean._id)) || {
          totalAssigned: 0,
          activeTasks: 0,
          resolvedTasks: 0,
        };
        return { ...clean, stats };
      });
    }

    const complaints = localStore.getCollection('complaints');
    let workers = localStore.getCollection('users').filter((u) => u.role === 'worker');
    if (departmentId) {
      workers = workers.filter((w) => String(w.department) === String(departmentId));
    }
    return workers
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((w) => {
        const clean = populateLocalUser(w);
        const assigned = complaints.filter((c) => String(c.assignedWorker) === String(w._id));
        return {
          ...clean,
          stats: {
            totalAssigned: assigned.length,
            activeTasks: assigned.filter((c) => ['assigned', 'in_progress'].includes(c.status)).length,
            resolvedTasks: assigned.filter((c) => c.status === 'resolved').length,
          },
        };
      });
  },

  async listAdmins() {
    if (isMongoConnected()) {
      const admins = await User.find({ role: 'admin', isActive: { $ne: false } }).exec();
      return admins.map(sanitizeUser);
    }
    return localStore
      .getCollection('users')
      .filter((u) => u.role === 'admin' && u.isActive !== false)
      .map(populateLocalUser);
  },

  async verifyPassword(plainPassword, hashedPassword) {
    if (!hashedPassword) return false;
    return bcrypt.compare(String(plainPassword), String(hashedPassword));
  },

  // ---------------- DEPARTMENTS ----------------
  async listDepartments() {
    if (isMongoConnected()) {
      const departments = await Department.find().sort({ name: 1 }).exec();
      const [workerCounts, complaintCounts] = await Promise.all([
        User.aggregate([
          { $match: { role: 'worker', department: { $ne: null } } },
          { $group: { _id: '$department', count: { $sum: 1 } } },
        ]),
        Complaint.aggregate([
          { $match: { department: { $ne: null } } },
          { $group: { _id: '$department', count: { $sum: 1 } } },
        ]),
      ]);
      const wMap = new Map(workerCounts.map((x) => [String(x._id), x.count]));
      const cMap = new Map(complaintCounts.map((x) => [String(x._id), x.count]));
      return departments.map((d) => ({
        ...d.toObject(),
        workerCount: wMap.get(String(d._id)) || 0,
        complaintCount: cMap.get(String(d._id)) || 0,
      }));
    }

    const users = localStore.getCollection('users');
    const complaints = localStore.getCollection('complaints');
    return localStore
      .getCollection('departments')
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((d) => ({
        ...d,
        workerCount: users.filter((u) => u.role === 'worker' && String(u.department) === String(d._id))
          .length,
        complaintCount: complaints.filter((c) => String(c.department) === String(d._id)).length,
      }));
  },

  async findDepartmentById(id) {
    if (!id) return null;
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await Department.findById(id).exec();
      return doc ? doc.toObject() : null;
    }
    return localStore.getCollection('departments').find((d) => String(d._id) === String(id)) || null;
  },

  async findDepartmentForCategory(category) {
    if (isMongoConnected()) {
      const doc = await Department.findOne({ categories: category }).exec();
      return doc ? doc.toObject() : null;
    }
    return (
      localStore
        .getCollection('departments')
        .find((d) => Array.isArray(d.categories) && d.categories.includes(category)) || null
    );
  },

  async createDepartment({ name, description, categories = [] }) {
    if (isMongoConnected()) {
      const doc = await Department.create({ name, description, categories });
      return { ...doc.toObject(), workerCount: 0, complaintCount: 0 };
    }
    const depts = localStore.getCollection('departments');
    if (depts.some((d) => d.name.toLowerCase() === String(name).trim().toLowerCase())) {
      const err = new Error('A department with this name already exists');
      err.statusCode = 409;
      throw err;
    }
    const now = new Date().toISOString();
    const record = {
      _id: generateObjectId(),
      name: String(name).trim(),
      description: String(description).trim(),
      categories,
      createdAt: now,
      updatedAt: now,
    };
    depts.push(record);
    localStore.save();
    return { ...record, workerCount: 0, complaintCount: 0 };
  },

  // ---------------- COMPLAINTS ----------------
  async createComplaint(payload) {
    const withSla = {
      ...payload,
      slaDueAt: payload.slaDueAt || computeSlaDueAt(new Date(), payload.priority || 'medium'),
      upvoteCount: payload.upvoteCount || 0,
      upvoters: Array.isArray(payload.upvoters) ? payload.upvoters : [],
      escalated: Boolean(payload.escalated),
    };
    if (isMongoConnected()) {
      const doc = await Complaint.create(withSla);
      const populated = await Complaint.findById(doc._id)
        .populate('reportedBy', 'name email phone')
        .populate('department', 'name description categories')
        .populate('assignedWorker', 'name email phone')
        .exec();
      return enrichComplaintMetadata(populated.toObject(), payload.reportedBy);
    }

    const complaints = localStore.getCollection('complaints');
    const now = new Date().toISOString();
    const record = {
      _id: generateObjectId(),
      ...withSla,
      createdAt: now,
      updatedAt: now,
    };
    complaints.unshift(record);
    localStore.save();
    return enrichComplaintMetadata(populateLocalComplaint(record), payload.reportedBy);
  },

  async findComplaintById(idOrCode, currentUserId = null) {
    if (!idOrCode) return null;
    const raw = String(idOrCode).trim();
    if (isMongoConnected()) {
      let doc = null;
      if (mongoose.Types.ObjectId.isValid(raw)) {
        doc = await Complaint.findById(raw)
          .populate('reportedBy', 'name email phone')
          .populate('department', 'name description categories')
          .populate('assignedWorker', 'name email phone')
          .exec();
      }
      if (!doc) {
        doc = await Complaint.findOne({ complaintId: raw })
          .populate('reportedBy', 'name email phone')
          .populate('department', 'name description categories')
          .populate('assignedWorker', 'name email phone')
          .exec();
      }
      if (!doc) return null;
      const fb = await Feedback.findOne({ complaint: doc._id })
        .populate('citizen', 'name email')
        .exec();
      return enrichComplaintMetadata(
        { ...doc.toObject(), feedback: fb ? fb.toObject() : null },
        currentUserId
      );
    }

    const found = localStore
      .getCollection('complaints')
      .find((c) => String(c._id) === raw || c.complaintId === raw);
    return enrichComplaintMetadata(populateLocalComplaint(found), currentUserId);
  },

  async listComplaints({
    status,
    category,
    priority,
    department,
    reportedBy,
    assignedWorker,
    search,
    sortBy = 'newest',
    overdueOnly = false,
    currentUserId = null,
    page = 1,
    limit = 12,
  }) {
    const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
    const safeLimit = Math.min(200, Math.max(1, Number.parseInt(limit, 10) || 12));
    const allowedSorts = ['newest', 'upvotes', 'sla', 'priority'];
    const safeSort = allowedSorts.includes(sortBy) ? sortBy : 'newest';
    const filterOverdue = overdueOnly === true || overdueOnly === 'true';

    if (isMongoConnected()) {
      const query = {};
      if (status && status !== 'all') query.status = String(status);
      if (category && category !== 'all') query.category = String(category);
      if (priority && priority !== 'all') query.priority = String(priority);
      if (department && mongoose.Types.ObjectId.isValid(department)) query.department = department;
      if (reportedBy && mongoose.Types.ObjectId.isValid(reportedBy)) query.reportedBy = reportedBy;
      if (assignedWorker && mongoose.Types.ObjectId.isValid(assignedWorker)) {
        query.assignedWorker = assignedWorker;
      }
      if (search && String(search).trim()) {
        const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
        query.$or = [
          { complaintId: regex },
          { title: regex },
          { description: regex },
          { address: regex },
        ];
      }

      if (filterOverdue || safeSort === 'sla' || safeSort === 'priority') {
        const rawItems = await Complaint.find(query)
          .populate('reportedBy', 'name email phone')
          .populate('department', 'name description')
          .populate('assignedWorker', 'name email phone')
          .exec();

        const complaintIds = rawItems.map((i) => i._id);
        const fbList = await Feedback.find({ complaint: { $in: complaintIds } }).exec();
        const fbMap = new Map(fbList.map((f) => [String(f.complaint), f.toObject()]));

        let enriched = rawItems.map((i) =>
          enrichComplaintMetadata(
            { ...i.toObject(), feedback: fbMap.get(String(i._id)) || null },
            currentUserId
          )
        );
        if (filterOverdue) {
          enriched = enriched.filter((c) => c.isOverdue);
        }

        const priorityRank = { critical: 4, high: 3, medium: 2, low: 1 };
        if (safeSort === 'upvotes') {
          enriched.sort((a, b) => b.upvoteCount - a.upvoteCount || new Date(b.createdAt) - new Date(a.createdAt));
        } else if (safeSort === 'sla') {
          enriched.sort((a, b) => {
            const aClosed = a.status === 'resolved' || a.status === 'rejected' ? 1 : 0;
            const bClosed = b.status === 'resolved' || b.status === 'rejected' ? 1 : 0;
            if (aClosed !== bClosed) return aClosed - bClosed;
            return new Date(a.slaDueAt) - new Date(b.slaDueAt);
          });
        } else if (safeSort === 'priority') {
          enriched.sort(
            (a, b) =>
              (priorityRank[b.priority] || 0) - (priorityRank[a.priority] || 0) ||
              b.upvoteCount - a.upvoteCount ||
              new Date(b.createdAt) - new Date(a.createdAt)
          );
        } else {
          enriched.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        }

        const total = enriched.length;
        return {
          items: enriched.slice((safePage - 1) * safeLimit, safePage * safeLimit),
          pagination: {
            total,
            page: safePage,
            limit: safeLimit,
            totalPages: Math.max(1, Math.ceil(total / safeLimit)),
          },
        };
      }

      const sortObj =
        safeSort === 'upvotes' ? { upvoteCount: -1, createdAt: -1 } : { createdAt: -1 };

      const [total, items] = await Promise.all([
        Complaint.countDocuments(query),
        Complaint.find(query)
          .populate('reportedBy', 'name email phone')
          .populate('department', 'name description')
          .populate('assignedWorker', 'name email phone')
          .sort(sortObj)
          .skip((safePage - 1) * safeLimit)
          .limit(safeLimit)
          .exec(),
      ]);

      const complaintIds = items.map((i) => i._id);
      const fbList = await Feedback.find({ complaint: { $in: complaintIds } }).exec();
      const fbMap = new Map(fbList.map((f) => [String(f.complaint), f.toObject()]));

      return {
        items: items.map((i) =>
          enrichComplaintMetadata(
            { ...i.toObject(), feedback: fbMap.get(String(i._id)) || null },
            currentUserId
          )
        ),
        pagination: {
          total,
          page: safePage,
          limit: safeLimit,
          totalPages: Math.max(1, Math.ceil(total / safeLimit)),
        },
      };
    }

    let items = localStore
      .getCollection('complaints')
      .slice()
      .map((c) => enrichComplaintMetadata(populateLocalComplaint(c), currentUserId));

    if (status && status !== 'all') items = items.filter((c) => c.status === String(status));
    if (category && category !== 'all') items = items.filter((c) => c.category === String(category));
    if (priority && priority !== 'all') items = items.filter((c) => c.priority === String(priority));
    if (department) items = items.filter((c) => String(c.department?._id || c.department) === String(department));
    if (reportedBy) items = items.filter((c) => String(c.reportedBy?._id || c.reportedBy) === String(reportedBy));
    if (assignedWorker) {
      items = items.filter(
        (c) => String(c.assignedWorker?._id || c.assignedWorker) === String(assignedWorker)
      );
    }
    if (filterOverdue) {
      items = items.filter((c) => c.isOverdue);
    }
    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase();
      items = items.filter(
        (c) =>
          (c.complaintId || '').toLowerCase().includes(q) ||
          (c.title || '').toLowerCase().includes(q) ||
          (c.description || '').toLowerCase().includes(q) ||
          (c.address || '').toLowerCase().includes(q)
      );
    }

    const priorityRank = { critical: 4, high: 3, medium: 2, low: 1 };
    if (safeSort === 'upvotes') {
      items.sort((a, b) => b.upvoteCount - a.upvoteCount || new Date(b.createdAt) - new Date(a.createdAt));
    } else if (safeSort === 'sla') {
      items.sort((a, b) => {
        const aClosed = a.status === 'resolved' || a.status === 'rejected' ? 1 : 0;
        const bClosed = b.status === 'resolved' || b.status === 'rejected' ? 1 : 0;
        if (aClosed !== bClosed) return aClosed - bClosed;
        return new Date(a.slaDueAt) - new Date(b.slaDueAt);
      });
    } else if (safeSort === 'priority') {
      items.sort(
        (a, b) =>
          (priorityRank[b.priority] || 0) - (priorityRank[a.priority] || 0) ||
          b.upvoteCount - a.upvoteCount ||
          new Date(b.createdAt) - new Date(a.createdAt)
      );
    } else {
      items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    const total = items.length;
    const paged = items.slice((safePage - 1) * safeLimit, safePage * safeLimit);

    return {
      items: paged,
      pagination: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
      },
    };
  },

  async findNearbyComplaints({
    lng,
    lat,
    radiusMeters = 5000,
    status,
    category,
    reportedBy,
    assignedWorker,
    openOnly = false,
    currentUserId = null,
  }) {
    const safeLng = Number(lng);
    const safeLat = Number(lat);
    const safeRadius = Math.min(50000, Math.max(50, Number(radiusMeters) || 5000));
    const filterOpen = openOnly === true || openOnly === 'true';

    if (isMongoConnected()) {
      const baseFilter = {};
      if (filterOpen) {
        baseFilter.status = { $in: ACTIVE_COMPLAINT_STATUSES };
      } else if (status && status !== 'all') {
        baseFilter.status = String(status);
      }
      if (category && category !== 'all') baseFilter.category = String(category);
      if (reportedBy) baseFilter.reportedBy = reportedBy;
      if (assignedWorker) baseFilter.assignedWorker = assignedWorker;

      try {
        const items = await Complaint.find({
          ...baseFilter,
          location: {
            $near: {
              $geometry: { type: 'Point', coordinates: [safeLng, safeLat] },
              $maxDistance: safeRadius,
            },
          },
        })
          .populate('reportedBy', 'name email phone')
          .populate('department', 'name')
          .populate('assignedWorker', 'name email')
          .limit(100)
          .exec();

        return items.map((doc) => {
          const obj = enrichComplaintMetadata(doc.toObject(), currentUserId);
          const [cLng, cLat] = obj.location.coordinates;
          return {
            ...obj,
            distanceMeters: Math.round(haversineMeters(safeLng, safeLat, cLng, cLat)),
          };
        });
      } catch {
        const allItems = await Complaint.find(baseFilter)
          .populate('reportedBy', 'name email phone')
          .populate('department', 'name')
          .populate('assignedWorker', 'name email')
          .limit(300)
          .exec();

        return allItems
          .map((doc) => {
            const obj = enrichComplaintMetadata(doc.toObject(), currentUserId);
            const [cLng, cLat] = obj.location?.coordinates || [0, 0];
            return {
              ...obj,
              distanceMeters: Math.round(haversineMeters(safeLng, safeLat, cLng, cLat)),
            };
          })
          .filter((c) => c.distanceMeters <= safeRadius)
          .sort((a, b) => a.distanceMeters - b.distanceMeters)
          .slice(0, 100);
      }
    }

    let items = localStore.getCollection('complaints').slice();
    if (filterOpen) {
      items = items.filter((c) => ACTIVE_COMPLAINT_STATUSES.includes(c.status));
    } else if (status && status !== 'all') {
      items = items.filter((c) => c.status === String(status));
    }
    if (category && category !== 'all') items = items.filter((c) => c.category === String(category));
    if (reportedBy) items = items.filter((c) => String(c.reportedBy) === String(reportedBy));
    if (assignedWorker) {
      items = items.filter((c) => String(c.assignedWorker) === String(assignedWorker));
    }

    return items
      .map((c) => {
        const [cLng, cLat] = c.location.coordinates;
        const distanceMeters = Math.round(haversineMeters(safeLng, safeLat, cLng, cLat));
        return {
          ...enrichComplaintMetadata(populateLocalComplaint(c), currentUserId),
          distanceMeters,
        };
      })
      .filter((c) => c.distanceMeters <= safeRadius)
      .sort((a, b) => a.distanceMeters - b.distanceMeters);
  },

  async toggleComplaintUpvote(complaintId, userId) {
    if (!complaintId || !userId) return null;
    const raw = String(complaintId).trim();
    const uidStr = String(userId);

    if (isMongoConnected()) {
      let doc = null;
      if (mongoose.Types.ObjectId.isValid(raw)) {
        doc = await Complaint.findById(raw).exec();
      }
      if (!doc) {
        doc = await Complaint.findOne({ complaintId: raw }).exec();
      }
      if (!doc) return null;

      const existingIdx = (doc.upvoters || []).findIndex((u) => String(u) === uidStr);
      let upvoted;
      if (existingIdx >= 0) {
        doc.upvoters.splice(existingIdx, 1);
        upvoted = false;
      } else {
        doc.upvoters.push(userId);
        upvoted = true;
      }
      doc.upvoteCount = doc.upvoters.length;
      await doc.save();

      const populated = await Complaint.findById(doc._id)
        .populate('reportedBy', 'name email phone')
        .populate('department', 'name description')
        .populate('assignedWorker', 'name email phone')
        .exec();

      return {
        upvoted,
        complaint: enrichComplaintMetadata(populated.toObject(), userId),
      };
    }

    const complaints = localStore.getCollection('complaints');
    const record = complaints.find((c) => String(c._id) === raw || c.complaintId === raw);
    if (!record) return null;

    if (!Array.isArray(record.upvoters)) record.upvoters = [];
    const idx = record.upvoters.findIndex((u) => String(u) === uidStr);
    let upvoted;
    if (idx >= 0) {
      record.upvoters.splice(idx, 1);
      upvoted = false;
    } else {
      record.upvoters.push(uidStr);
      upvoted = true;
    }
    record.upvoteCount = record.upvoters.length;
    record.updatedAt = new Date().toISOString();
    localStore.save();

    return {
      upvoted,
      complaint: enrichComplaintMetadata(populateLocalComplaint(record), userId),
    };
  },

  async updateComplaint(id, updates, timelineEntry = null) {
    if (isMongoConnected()) {
      const updateDoc = { $set: updates };
      if (timelineEntry) {
        updateDoc.$push = { timeline: timelineEntry };
      }
      const doc = await Complaint.findByIdAndUpdate(id, updateDoc, {
        returnDocument: 'after',
        runValidators: true,
      })
        .populate('reportedBy', 'name email phone')
        .populate('department', 'name description')
        .populate('assignedWorker', 'name email phone')
        .exec();
      if (!doc) return null;
      const fb = await Feedback.findOne({ complaint: doc._id }).exec();
      return enrichComplaintMetadata({ ...doc.toObject(), feedback: fb ? fb.toObject() : null });
    }

    const complaints = localStore.getCollection('complaints');
    const record = complaints.find((c) => String(c._id) === String(id));
    if (!record) return null;
    Object.assign(record, updates, { updatedAt: new Date().toISOString() });
    if (timelineEntry) {
      record.timeline = Array.isArray(record.timeline) ? record.timeline : [];
      record.timeline.push({ ...timelineEntry, timestamp: timelineEntry.timestamp || new Date().toISOString() });
    }
    localStore.save();
    return enrichComplaintMetadata(populateLocalComplaint(record));
  },

  // ---------------- SLA AUTO-ESCALATION ----------------
  async runSlaEscalationPass() {
    const escalatedItems = [];
    const now = new Date();
    const nowIso = now.toISOString();

    if (isMongoConnected()) {
      const openDocs = await Complaint.find({
        status: { $in: ACTIVE_COMPLAINT_STATUSES },
        escalated: { $ne: true },
      })
        .populate('reportedBy', 'name email phone')
        .populate('department', 'name')
        .populate('assignedWorker', 'name email phone')
        .exec();

      for (const doc of openDocs) {
        const slaDueAt = doc.slaDueAt
          ? new Date(doc.slaDueAt)
          : new Date(computeSlaDueAt(doc.createdAt, doc.priority));
        if (now.getTime() > slaDueAt.getTime()) {
          const nextPriority =
            doc.priority === 'low'
              ? 'medium'
              : doc.priority === 'medium'
              ? 'high'
              : 'critical';

          doc.escalated = true;
          doc.escalatedAt = now;
          doc.slaDueAt = slaDueAt;
          if (doc.priority !== nextPriority) {
            doc.priority = nextPriority;
          }
          doc.timeline.push(
            createTimelineEntry({
              previousStatus: doc.status,
              newStatus: doc.status,
              user: { name: 'SLA Escalation Monitor', role: 'system' },
              remarks: `SLA deadline breached; automatically escalated to ${nextPriority.toUpperCase()} priority.`,
            })
          );
          await doc.save();
          escalatedItems.push(enrichComplaintMetadata(doc.toObject()));
        }
      }
      return escalatedItems;
    }

    const complaints = localStore.getCollection('complaints');
    let mutated = false;
    for (const c of complaints) {
      if (!ACTIVE_COMPLAINT_STATUSES.includes(c.status) || c.escalated) continue;
      const slaDueAt = c.slaDueAt || computeSlaDueAt(c.createdAt, c.priority);
      if (now.getTime() > new Date(slaDueAt).getTime()) {
        const nextPriority =
          c.priority === 'low' ? 'medium' : c.priority === 'medium' ? 'high' : 'critical';
        c.escalated = true;
        c.escalatedAt = nowIso;
        c.slaDueAt = slaDueAt;
        c.priority = nextPriority;
        c.timeline = Array.isArray(c.timeline) ? c.timeline : [];
        c.timeline.push(
          createTimelineEntry({
            previousStatus: c.status,
            newStatus: c.status,
            user: { name: 'SLA Escalation Monitor', role: 'system' },
            remarks: `SLA deadline breached; automatically escalated to ${nextPriority.toUpperCase()} priority.`,
          })
        );
        c.updatedAt = nowIso;
        mutated = true;
        escalatedItems.push(enrichComplaintMetadata(populateLocalComplaint(c)));
      }
    }
    if (mutated) localStore.save();
    return escalatedItems;
  },

  // ---------------- NOTIFICATIONS ----------------
  async createNotification({
    recipient,
    type = 'status_change',
    title,
    message,
    complaint = null,
    complaintCode = '',
    link = '',
  }) {
    if (!recipient) return null;
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(recipient)) return null;
      const doc = await Notification.create({
        recipient,
        type,
        title: String(title).slice(0, 160),
        message: String(message).slice(0, 600),
        complaint: complaint && mongoose.Types.ObjectId.isValid(complaint) ? complaint : null,
        complaintCode: String(complaintCode || ''),
        link: String(link || ''),
        isRead: false,
      });
      return doc.toObject();
    }

    const notifications = localStore.getCollection('notifications');
    const now = new Date().toISOString();
    const record = {
      _id: generateObjectId(),
      recipient: String(recipient),
      type,
      title: String(title).slice(0, 160),
      message: String(message).slice(0, 600),
      complaint: complaint ? String(complaint) : null,
      complaintCode: String(complaintCode || ''),
      link: String(link || ''),
      isRead: false,
      createdAt: now,
      updatedAt: now,
    };
    notifications.unshift(record);
    // Keep local store bounded cleanly
    if (notifications.length > 500) notifications.length = 500;
    localStore.save();
    return record;
  },

  async listNotificationsForUser(userId, limit = 30) {
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 30));
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(userId)) {
        return { items: [], unreadCount: 0 };
      }
      const [items, unreadCount] = await Promise.all([
        Notification.find({ recipient: userId })
          .sort({ createdAt: -1 })
          .limit(safeLimit)
          .lean()
          .exec(),
        Notification.countDocuments({ recipient: userId, isRead: false }),
      ]);
      return { items, unreadCount };
    }

    const all = localStore
      .getCollection('notifications')
      .filter((n) => String(n.recipient) === String(userId))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return {
      items: all.slice(0, safeLimit),
      unreadCount: all.filter((n) => !n.isRead).length,
    };
  },

  async markNotificationRead(notificationId, userId) {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(notificationId)) return null;
      const doc = await Notification.findOneAndUpdate(
        { _id: notificationId, recipient: userId },
        { $set: { isRead: true } },
        { returnDocument: 'after' }
      ).exec();
      return doc ? doc.toObject() : null;
    }

    const notifications = localStore.getCollection('notifications');
    const item = notifications.find(
      (n) => String(n._id) === String(notificationId) && String(n.recipient) === String(userId)
    );
    if (!item) return null;
    item.isRead = true;
    item.updatedAt = new Date().toISOString();
    localStore.save();
    return item;
  },

  async markAllNotificationsRead(userId) {
    if (isMongoConnected()) {
      await Notification.updateMany({ recipient: userId, isRead: false }, { $set: { isRead: true } }).exec();
      return true;
    }
    const notifications = localStore.getCollection('notifications');
    let changed = false;
    for (const n of notifications) {
      if (String(n.recipient) === String(userId) && !n.isRead) {
        n.isRead = true;
        changed = true;
      }
    }
    if (changed) localStore.save();
    return true;
  },

  // ---------------- FEEDBACK ----------------
  async createFeedback({ complaint, citizen, rating, comment = '' }) {
    if (isMongoConnected()) {
      const existing = await Feedback.findOne({ complaint, citizen }).exec();
      if (existing) {
        const err = new Error('You have already submitted feedback for this complaint');
        err.statusCode = 409;
        throw err;
      }
      const doc = await Feedback.create({ complaint, citizen, rating, comment });
      const populated = await Feedback.findById(doc._id)
        .populate('citizen', 'name email')
        .populate('complaint', 'complaintId title category')
        .exec();
      return populated.toObject();
    }

    const feedbacks = localStore.getCollection('feedbacks');
    const duplicate = feedbacks.find(
      (f) => String(f.complaint) === String(complaint) && String(f.citizen) === String(citizen)
    );
    if (duplicate) {
      const err = new Error('You have already submitted feedback for this complaint');
      err.statusCode = 409;
      throw err;
    }

    const now = new Date().toISOString();
    const record = {
      _id: generateObjectId(),
      complaint,
      citizen,
      rating: Number(rating),
      comment: String(comment || '').trim(),
      createdAt: now,
      updatedAt: now,
    };
    feedbacks.unshift(record);
    localStore.save();
    const user = localStore.getCollection('users').find((u) => String(u._id) === String(citizen));
    return {
      ...record,
      citizen: user ? { _id: user._id, name: user.name, email: user.email } : null,
    };
  },

  async findFeedbackByComplaint(complaintId) {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(complaintId)) return null;
      const doc = await Feedback.findOne({ complaint: complaintId })
        .populate('citizen', 'name email')
        .populate('complaint', 'complaintId title category status')
        .exec();
      return doc ? doc.toObject() : null;
    }

    const found = localStore
      .getCollection('feedbacks')
      .find((f) => String(f.complaint) === String(complaintId));
    if (!found) return null;
    const user = localStore
      .getCollection('users')
      .find((u) => String(u._id) === String(found.citizen));
    const comp = localStore
      .getCollection('complaints')
      .find((c) => String(c._id) === String(found.complaint));
    return {
      ...found,
      citizen: user ? { _id: user._id, name: user.name, email: user.email } : null,
      complaint: comp
        ? { _id: comp._id, complaintId: comp.complaintId, title: comp.title, category: comp.category }
        : null,
    };
  },

  async listAllFeedback() {
    if (isMongoConnected()) {
      const items = await Feedback.find()
        .populate('citizen', 'name email')
        .populate({
          path: 'complaint',
          select: 'complaintId title category department assignedWorker',
          populate: [
            { path: 'department', select: 'name' },
            { path: 'assignedWorker', select: 'name' },
          ],
        })
        .sort({ createdAt: -1 })
        .exec();
      return items.map((f) => f.toObject());
    }

    const users = localStore.getCollection('users');
    const complaints = localStore.getCollection('complaints');
    const departments = localStore.getCollection('departments');
    return localStore
      .getCollection('feedbacks')
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((f) => {
        const citizen = users.find((u) => String(u._id) === String(f.citizen));
        const comp = complaints.find((c) => String(c._id) === String(f.complaint));
        const dept = comp?.department
          ? departments.find((d) => String(d._id) === String(comp.department))
          : null;
        const worker = comp?.assignedWorker
          ? users.find((u) => String(u._id) === String(comp.assignedWorker))
          : null;
        return {
          ...f,
          citizen: citizen ? { _id: citizen._id, name: citizen.name, email: citizen.email } : null,
          complaint: comp
            ? {
                _id: comp._id,
                complaintId: comp.complaintId,
                title: comp.title,
                category: comp.category,
                department: dept ? { _id: dept._id, name: dept.name } : null,
                assignedWorker: worker ? { _id: worker._id, name: worker.name } : null,
              }
            : null,
        };
      });
  },

  // ---------------- ANALYTICS ----------------
  async getAnalyticsSummary() {
    let complaints;
    let departments;
    let workersCount;
    let citizensCount;
    let feedbacks;

    if (isMongoConnected()) {
      [complaints, departments, workersCount, citizensCount, feedbacks] = await Promise.all([
        Complaint.find()
          .populate('department', 'name')
          .populate('assignedWorker', 'name')
          .lean()
          .exec(),
        Department.find().lean().exec(),
        User.countDocuments({ role: 'worker' }),
        User.countDocuments({ role: 'citizen' }),
        Feedback.find().lean().exec(),
      ]);
    } else {
      complaints = localStore.getCollection('complaints').map(populateLocalComplaint);
      departments = localStore.getCollection('departments');
      const users = localStore.getCollection('users');
      workersCount = users.filter((u) => u.role === 'worker').length;
      citizensCount = users.filter((u) => u.role === 'citizen').length;
      feedbacks = localStore.getCollection('feedbacks');
    }

    const statusCounts = {
      total: complaints.length,
      pending: 0,
      verified: 0,
      assigned: 0,
      in_progress: 0,
      resolved: 0,
      rejected: 0,
    };

    const categoryMap = new Map();
    const deptMap = new Map();
    const priorityMap = { low: 0, medium: 0, high: 0, critical: 0 };

    for (const d of departments) {
      deptMap.set(String(d._id), {
        departmentId: String(d._id),
        name: d.name,
        total: 0,
        resolved: 0,
        pending: 0,
        inProgress: 0,
        overdue: 0,
      });
    }

    let resolvedDurationSumHours = 0;
    let resolvedWithDurationCount = 0;
    let overdueCount = 0;
    let escalatedCount = 0;
    let resolvedWithinSlaCount = 0;
    let totalUpvotes = 0;

    const enrichedComplaints = complaints.map((c) => enrichComplaintMetadata(c));

    for (const c of enrichedComplaints) {
      if (statusCounts[c.status] !== undefined) statusCounts[c.status] += 1;
      if (priorityMap[c.priority] !== undefined) priorityMap[c.priority] += 1;
      if (c.isOverdue) overdueCount += 1;
      if (c.escalated && ACTIVE_COMPLAINT_STATUSES.includes(c.status)) escalatedCount += 1;
      totalUpvotes += Number(c.upvoteCount || 0);

      const catKey = c.category || 'Other civic issues';
      categoryMap.set(catKey, (categoryMap.get(catKey) || 0) + 1);

      const deptId = c.department?._id ? String(c.department._id) : null;
      if (deptId && deptMap.has(deptId)) {
        const entry = deptMap.get(deptId);
        entry.total += 1;
        if (c.status === 'resolved') entry.resolved += 1;
        else if (['pending', 'verified'].includes(c.status)) entry.pending += 1;
        else if (['assigned', 'in_progress'].includes(c.status)) entry.inProgress += 1;
        if (c.isOverdue) entry.overdue += 1;
      }

      if (c.status === 'resolved') {
        const start = new Date(c.createdAt).getTime();
        const end = new Date(c.resolvedAt || c.updatedAt).getTime();
        if (!Number.isNaN(start) && !Number.isNaN(end) && end >= start) {
          resolvedDurationSumHours += (end - start) / (1000 * 3600);
          resolvedWithDurationCount += 1;
        }
        if (!c.slaBreached) {
          resolvedWithinSlaCount += 1;
        }
      }
    }

    const activeTotal =
      statusCounts.pending +
      statusCounts.verified +
      statusCounts.assigned +
      statusCounts.in_progress;
    const slaEvaluatedTotal = activeTotal + statusCounts.resolved;
    const slaCompliantCount = activeTotal - overdueCount + resolvedWithinSlaCount;
    const slaComplianceRate =
      slaEvaluatedTotal > 0 ? Math.round((slaCompliantCount / slaEvaluatedTotal) * 100) : 100;

    const averageResolutionHours =
      resolvedWithDurationCount > 0
        ? Number((resolvedDurationSumHours / resolvedWithDurationCount).toFixed(1))
        : 0;

    const avgRating =
      feedbacks.length > 0
        ? Number(
            (feedbacks.reduce((acc, f) => acc + Number(f.rating || 0), 0) / feedbacks.length).toFixed(
              2
            )
          )
        : 0;

    // 7-day trend
    const trendMap = new Map();
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      trendMap.set(key, {
        date: key,
        label: d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
        reported: 0,
        resolved: 0,
      });
    }
    for (const c of enrichedComplaints) {
      const createdKey = new Date(c.createdAt).toISOString().slice(0, 10);
      if (trendMap.has(createdKey)) trendMap.get(createdKey).reported += 1;
      if (c.status === 'resolved') {
        const resKey = new Date(c.resolvedAt || c.updatedAt).toISOString().slice(0, 10);
        if (trendMap.has(resKey)) trendMap.get(resKey).resolved += 1;
      }
    }

    const overdueComplaints = enrichedComplaints
      .filter((c) => c.isOverdue)
      .sort((a, b) => new Date(a.slaDueAt) - new Date(b.slaDueAt))
      .slice(0, 6);

    return {
      counts: statusCounts,
      departmentStats: Array.from(deptMap.values()),
      categoryStats: Array.from(categoryMap.entries()).map(([category, count]) => ({
        category,
        count,
      })),
      priorityStats: Object.entries(priorityMap).map(([priority, count]) => ({
        priority,
        count,
      })),
      dailyTrend: Array.from(trendMap.values()),
      averageResolutionHours,
      averageRating: avgRating,
      feedbackCount: feedbacks.length,
      workersCount,
      citizensCount,
      departmentsCount: departments.length,
      slaMetrics: {
        overdueCount,
        escalatedCount,
        slaComplianceRate,
        totalUpvotes,
        overdueComplaints,
      },
    };
  },
};

export default dbAdapter;
