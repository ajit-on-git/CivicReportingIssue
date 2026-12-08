export type UserRole = 'citizen' | 'admin' | 'worker';

export type ComplaintStatus =
  | 'pending'
  | 'verified'
  | 'assigned'
  | 'in_progress'
  | 'resolved'
  | 'rejected';

export type ComplaintPriority = 'low' | 'medium' | 'high' | 'critical';

export const ISSUE_CATEGORIES = [
  'Road damage and potholes',
  'Garbage and waste overflow',
  'Water leakage',
  'Drainage problems',
  'Broken streetlights',
  'Public sanitation',
  'Other civic issues',
] as const;

export type IssueCategory = (typeof ISSUE_CATEGORIES)[number];

export interface DepartmentSummary {
  _id: string;
  name: string;
  description?: string;
  categories?: string[];
  workerCount?: number;
  complaintCount?: number;
  createdAt?: string;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  role: UserRole;
  department?: DepartmentSummary | null;
  isActive?: boolean;
  createdAt?: string;
  stats?: {
    totalAssigned: number;
    activeTasks: number;
    resolvedTasks: number;
  };
}

export interface NotificationItem {
  _id: string;
  recipient: string;
  type: 'status_change' | 'assignment' | 'sla_escalation' | 'upvote' | 'system';
  title: string;
  message: string;
  complaint?: string | null;
  complaintCode?: string;
  link?: string;
  isRead: boolean;
  createdAt: string;
}

export interface TimelineEntry {
  previousStatus: ComplaintStatus | null;
  newStatus: ComplaintStatus;
  updatedBy?: string | null;
  updatedByName: string;
  updatedByRole: string;
  timestamp: string;
  remarks: string;
}

export interface FeedbackRecord {
  _id: string;
  complaint:
    | string
    | {
        _id: string;
        complaintId: string;
        title: string;
        category: string;
        department?: { _id: string; name: string } | null;
        assignedWorker?: { _id: string; name: string } | null;
      };
  citizen:
    | string
    | {
        _id: string;
        name: string;
        email: string;
      };
  rating: number;
  comment: string;
  createdAt: string;
}

export interface Complaint {
  _id: string;
  complaintId: string;
  title: string;
  description: string;
  category: IssueCategory;
  image: string;
  location: {
    type: 'Point';
    coordinates: [number, number]; // [longitude, latitude]
  };
  address: string;
  status: ComplaintStatus;
  priority: ComplaintPriority;
  rejectionReason?: string;
  reportedBy?: {
    _id: string;
    name: string;
    email?: string;
    phone?: string;
  } | null;
  department?: DepartmentSummary | null;
  assignedWorker?: {
    _id: string;
    name: string;
    email?: string;
    phone?: string;
  } | null;
  resolutionImage?: string;
  resolutionNotes?: string;
  resolvedAt?: string | null;
  upvoteCount?: number;
  hasUpvoted?: boolean;
  slaDueAt?: string;
  slaHours?: number;
  isOverdue?: boolean;
  slaBreached?: boolean;
  slaRemainingMs?: number;
  escalated?: boolean;
  timeline?: TimelineEntry[];
  feedback?: FeedbackRecord | null;
  distanceMeters?: number;
  createdAt: string;
  updatedAt: string;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AnalyticsSummary {
  counts: {
    total: number;
    pending: number;
    verified: number;
    assigned: number;
    in_progress: number;
    resolved: number;
    rejected: number;
  };
  departmentStats: Array<{
    departmentId: string;
    name: string;
    total: number;
    resolved: number;
    pending: number;
    inProgress: number;
    overdue?: number;
  }>;
  categoryStats: Array<{
    category: string;
    count: number;
  }>;
  priorityStats: Array<{
    priority: ComplaintPriority;
    count: number;
  }>;
  dailyTrend: Array<{
    date: string;
    label: string;
    reported: number;
    resolved: number;
  }>;
  averageResolutionHours: number;
  averageRating: number;
  feedbackCount: number;
  workersCount: number;
  citizensCount: number;
  departmentsCount: number;
  slaMetrics?: {
    overdueCount: number;
    escalatedCount: number;
    slaComplianceRate: number;
    totalUpvotes: number;
    overdueComplaints: Complaint[];
  };
  recentComplaints?: Complaint[];
}
