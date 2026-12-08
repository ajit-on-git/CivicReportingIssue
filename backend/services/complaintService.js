import { ISSUE_CATEGORIES } from '../models/Department.js';
import { COMPLAINT_STATUSES, COMPLAINT_PRIORITIES } from '../models/Complaint.js';

/**
 * Valid workflow state transitions enforced server-side.
 */
export const VALID_STATUS_TRANSITIONS = {
  pending: ['verified', 'rejected'],
  verified: ['assigned', 'rejected'],
  assigned: ['in_progress', 'assigned'],
  in_progress: ['resolved'],
  resolved: [],
  rejected: [],
};

export function canTransitionStatus(currentStatus, nextStatus) {
  const allowed = VALID_STATUS_TRANSITIONS[currentStatus] || [];
  return allowed.includes(nextStatus);
}

export function isValidCategory(category) {
  return ISSUE_CATEGORIES.includes(category);
}

export function isValidPriority(priority) {
  return COMPLAINT_PRIORITIES.includes(priority);
}

export function isValidStatus(status) {
  return COMPLAINT_STATUSES.includes(status);
}

export function parseGeoCoordinates(longitude, latitude) {
  const lng = Number(longitude);
  const lat = Number(latitude);
  if (
    !Number.isFinite(lng) ||
    !Number.isFinite(lat) ||
    lng < -180 ||
    lng > 180 ||
    lat < -90 ||
    lat > 90
  ) {
    return null;
  }
  return [lng, lat];
}

export const SLA_HOURS_BY_PRIORITY = {
  critical: 24,
  high: 48,
  medium: 72,
  low: 120,
};

export const ACTIVE_COMPLAINT_STATUSES = ['pending', 'verified', 'assigned', 'in_progress'];

export function getSlaHoursForPriority(priority = 'medium') {
  return SLA_HOURS_BY_PRIORITY[priority] || SLA_HOURS_BY_PRIORITY.medium;
}

export function computeSlaDueAt(createdAt, priority = 'medium') {
  const baseMs = createdAt ? new Date(createdAt).getTime() : Date.now();
  const safeBase = Number.isNaN(baseMs) ? Date.now() : baseMs;
  const hours = getSlaHoursForPriority(priority);
  return new Date(safeBase + hours * 3600 * 1000).toISOString();
}

export function enrichComplaintMetadata(complaint, currentUserId = null) {
  if (!complaint) return null;
  const priority = complaint.priority || 'medium';
  const slaHours = getSlaHoursForPriority(priority);
  const slaDueAt = complaint.slaDueAt
    ? new Date(complaint.slaDueAt).toISOString()
    : computeSlaDueAt(complaint.createdAt, priority);

  const dueMs = new Date(slaDueAt).getTime();
  const nowMs = Date.now();
  const isClosed = complaint.status === 'resolved' || complaint.status === 'rejected';
  const resolvedMs = complaint.resolvedAt ? new Date(complaint.resolvedAt).getTime() : null;

  const isOverdue = !isClosed && nowMs > dueMs;
  const slaBreached = isOverdue || (complaint.status === 'resolved' && resolvedMs !== null && resolvedMs > dueMs);
  const slaRemainingMs = isClosed ? 0 : dueMs - nowMs;

  const upvoterIds = Array.isArray(complaint.upvoters)
    ? complaint.upvoters.map((id) => String(id?._id || id))
    : [];
  const upvoteCount =
    typeof complaint.upvoteCount === 'number' && complaint.upvoteCount >= upvoterIds.length
      ? complaint.upvoteCount
      : upvoterIds.length;
  const hasUpvoted = currentUserId ? upvoterIds.includes(String(currentUserId)) : false;

  const out = {
    ...complaint,
    slaHours,
    slaDueAt,
    isOverdue,
    slaBreached,
    slaRemainingMs,
    escalated: Boolean(complaint.escalated || isOverdue),
    upvoteCount,
    hasUpvoted,
  };
  delete out.upvoters;
  return out;
}

export function createTimelineEntry({ previousStatus, newStatus, user, remarks = '' }) {
  return {
    previousStatus: previousStatus || null,
    newStatus,
    updatedBy: user?._id || null,
    updatedByName: user?.name || 'System',
    updatedByRole: user?.role || 'system',
    timestamp: new Date().toISOString(),
    remarks: String(remarks || '').trim(),
  };
}
