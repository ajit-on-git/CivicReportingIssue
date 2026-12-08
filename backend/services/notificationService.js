import dbAdapter from './dbAdapter.js';

export function getNotificationDeliveryStatus() {
  return {
    inAppEnabled: true,
  };
}

const STATUS_LABELS = {
  pending: 'Pending Review',
  verified: 'Verified',
  assigned: 'Assigned to Field Worker',
  in_progress: 'Work In Progress',
  resolved: 'Resolved',
  rejected: 'Rejected',
};

/**
 * Dispatches role-specific in-app notifications across citizens, field workers,
 * and municipal admins whenever a complaint changes state.
 */
export async function notifyComplaintStatusChange({
  complaint,
  complaintId,
  previousStatus,
  newStatus,
  actorName,
  remarks = '',
}) {
  const code = complaint?.complaintId || complaintId || '';
  if (process.env.NODE_ENV !== 'test') {
    console.info(
      `[CivicConnect Event] ${code}: ${previousStatus || 'new'} -> ${newStatus} (by ${actorName})`
    );
  }

  if (!complaint) return;

  const statusLabel = STATUS_LABELS[newStatus] || newStatus;
  const priorityLabel = String(complaint.priority || 'medium').toUpperCase();
  const tasks = [];

  // 1. CITIZEN NOTIFICATIONS (Submission Confirmation + Every Lifecycle Update)
  const reporterId = complaint.reportedBy?._id || complaint.reportedBy;
  if (reporterId) {
    const citizenLink = `/citizen/complaints/${complaint._id}`;
    const isInitialSubmission = newStatus === 'pending' && !previousStatus;
    const title = isInitialSubmission
      ? `Complaint Received: ${code}`
      : `Complaint ${code}: ${statusLabel}`;

    const message = isInitialSubmission
      ? `Thank you for reporting "${complaint.title}". Your issue has been logged under ${complaint.category} and queued for municipal verification.`
      : newStatus === 'assigned' && complaint.assignedWorker?.name
      ? `Your issue "${complaint.title}" has been assigned to field worker ${complaint.assignedWorker.name} (${complaint.department?.name || 'Municipal Unit'}).`
      : newStatus === 'in_progress'
      ? `Field repair work has started on "${complaint.title}" by ${actorName}.`
      : newStatus === 'resolved'
      ? `Your issue "${complaint.title}" has been marked Resolved. Inspect the before-and-after completion photos and submit your feedback rating.`
      : newStatus === 'rejected'
      ? `Your issue "${complaint.title}" was rejected during review. Reason: ${complaint.rejectionReason || remarks || 'See complaint details.'}`
      : `Status updated from ${STATUS_LABELS[previousStatus] || previousStatus} to ${statusLabel} by ${actorName}.${remarks ? ` Remarks: ${remarks}` : ''}`;

    tasks.push(
      dbAdapter.createNotification({
        recipient: reporterId,
        type: newStatus === 'assigned' ? 'assignment' : 'status_change',
        title,
        message,
        complaint: complaint._id,
        complaintCode: code,
        link: citizenLink,
      })
    );
  }

  // 2. FIELD WORKER NOTIFICATIONS (New Assignment Dispatch)
  const workerId = complaint.assignedWorker?._id || complaint.assignedWorker;
  if (newStatus === 'assigned' && workerId) {
    const workerLink = `/worker/tasks/${complaint._id}`;
    const title = `New Field Assignment: ${code}`;
    const message = `You have been assigned to resolve "${complaint.title}" (${priorityLabel} priority, SLA target: ${complaint.slaHours || 72} hours).`;

    tasks.push(
      dbAdapter.createNotification({
        recipient: workerId,
        type: 'assignment',
        title,
        message,
        complaint: complaint._id,
        complaintCode: code,
        link: workerLink,
      })
    );
  }

  // 3. MUNICIPAL ADMIN NOTIFICATIONS (New Citizen Report + Field Completion Proof)
  if (newStatus === 'pending' || newStatus === 'resolved') {
    const admins = await dbAdapter.listAdmins();
    const adminLink = `/admin/complaints?inspect=${encodeURIComponent(complaint._id)}`;
    const title =
      newStatus === 'pending'
        ? `New Citizen Report: ${code}`
        : `Field Repair Completed: ${code}`;
    const message =
      newStatus === 'pending'
        ? `${actorName} submitted "${complaint.title}" under ${complaint.category}. Ready for admin verification and department dispatch.`
        : `${actorName} marked "${complaint.title}" as Resolved. Completion photograph and notes are ready for review.`;

    for (const admin of admins) {
      tasks.push(
        dbAdapter.createNotification({
          recipient: admin._id,
          type: 'status_change',
          title,
          message,
          complaint: complaint._id,
          complaintCode: code,
          link: adminLink,
        })
      );
    }
  }

  await Promise.allSettled(tasks);
}

/**
 * Alerts Municipal Admins and Assigned Field Worker in-app on SLA breach.
 */
export async function notifySlaEscalation(complaint) {
  if (!complaint) return;
  const code = complaint.complaintId;
  const tasks = [];

  const admins = await dbAdapter.listAdmins();
  const adminLink = `/admin/complaints?inspect=${encodeURIComponent(complaint._id)}`;
  const title = `SLA Overdue Escalation: ${code}`;
  const priorityLabel = String(complaint.priority || 'high').toUpperCase();
  const message = `"${complaint.title}" exceeded its SLA resolution deadline and was auto-escalated to ${priorityLabel} priority.`;

  for (const admin of admins) {
    tasks.push(
      dbAdapter.createNotification({
        recipient: admin._id,
        type: 'sla_escalation',
        title,
        message,
        complaint: complaint._id,
        complaintCode: code,
        link: adminLink,
      })
    );
  }

  const workerId = complaint.assignedWorker?._id || complaint.assignedWorker;
  if (workerId) {
    const workerLink = `/worker/tasks/${complaint._id}`;
    tasks.push(
      dbAdapter.createNotification({
        recipient: workerId,
        type: 'sla_escalation',
        title,
        message,
        complaint: complaint._id,
        complaintCode: code,
        link: workerLink,
      })
    );
  }

  await Promise.allSettled(tasks);
}

/**
 * Adds an in-app welcome notification when an Admin provisions a new Field Worker account.
 */
export async function notifyWorkerAccountCreated({ worker, departmentName }) {
  if (!worker?._id) return;
  await dbAdapter.createNotification({
    recipient: worker._id,
    type: 'system',
    title: 'Field Worker Account Activated',
    message: `Your CivicConnect field worker account has been provisioned under ${departmentName || 'Municipal Operations'}.`,
    link: '/worker',
  });
}

export async function notifyUpvoteMilestone(complaint, voterName) {
  if (!complaint || !complaint.upvoteCount) return;
  const milestones = [1, 3, 5, 10, 25];
  if (!milestones.includes(complaint.upvoteCount)) return;

  const reporterId = complaint.reportedBy?._id || complaint.reportedBy;
  if (!reporterId) return;

  await dbAdapter.createNotification({
    recipient: reporterId,
    type: 'upvote',
    title: `Community Support on ${complaint.complaintId}`,
    message: `${voterName} endorsed your issue "${complaint.title}" (${complaint.upvoteCount} total citizen upvotes).`,
    complaint: complaint._id,
    complaintCode: complaint.complaintId,
    link: `/citizen/complaints/${complaint._id}`,
  });
}

export default {
  notifyComplaintStatusChange,
  notifySlaEscalation,
  notifyWorkerAccountCreated,
  notifyUpvoteMilestone,
  getNotificationDeliveryStatus,
};
