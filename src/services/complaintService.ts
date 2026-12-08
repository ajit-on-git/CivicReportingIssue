import api from './api';
import type { Complaint, PaginationMeta, ComplaintPriority } from '../types';

export interface ComplaintFilterParams {
  status?: string;
  category?: string;
  priority?: string;
  department?: string;
  search?: string;
  sortBy?: 'newest' | 'upvotes' | 'sla' | 'priority';
  overdueOnly?: boolean;
  page?: number;
  limit?: number;
}

export const complaintService = {
  async getPublicOverview(): Promise<{
    counts: {
      total: number;
      pending: number;
      verified: number;
      assigned: number;
      in_progress: number;
      resolved: number;
      rejected: number;
    };
    averageResolutionHours: number;
    averageRating: number;
    departmentsCount: number;
    complaints: Complaint[];
  }> {
    const res = await api.get('/complaints/public');
    return res.data.data;
  },

  async submitComplaint(formData: FormData): Promise<Complaint> {
    const res = await api.post('/complaints', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data.complaint;
  },

  async getMyComplaints(
    params: ComplaintFilterParams = {}
  ): Promise<{ items: Complaint[]; pagination: PaginationMeta }> {
    const res = await api.get('/complaints/my', { params });
    return res.data.data;
  },

  async getAllComplaints(
    params: ComplaintFilterParams = {}
  ): Promise<{ items: Complaint[]; pagination: PaginationMeta }> {
    const res = await api.get('/complaints', { params });
    return res.data.data;
  },

  async getComplaintById(id: string): Promise<Complaint> {
    const res = await api.get(`/complaints/${encodeURIComponent(id)}`);
    return res.data.data.complaint;
  },

  async getNearbyComplaints(params: {
    lng: number;
    lat: number;
    radius?: number;
    status?: string;
    category?: string;
    openOnly?: boolean;
  }): Promise<Complaint[]> {
    const res = await api.get('/complaints/nearby', { params });
    return res.data.data.complaints;
  },

  async toggleUpvote(
    id: string
  ): Promise<{ upvoted: boolean; upvoteCount: number; complaint: Complaint }> {
    const res = await api.post(`/complaints/${encodeURIComponent(id)}/upvote`);
    return res.data.data;
  },

  async exportCsv(params: ComplaintFilterParams = {}): Promise<Blob> {
    const res = await api.get('/complaints/export/csv', {
      params,
      responseType: 'blob',
    });
    return res.data;
  },

  async updateStatus(
    id: string,
    payload: {
      status: 'verified' | 'rejected';
      remarks?: string;
      rejectionReason?: string;
      priority?: ComplaintPriority;
    }
  ): Promise<Complaint> {
    const res = await api.patch(`/complaints/${encodeURIComponent(id)}/status`, payload);
    return res.data.data.complaint;
  },

  async assignComplaint(
    id: string,
    payload: {
      departmentId: string;
      workerId: string;
      priority?: ComplaintPriority;
      remarks?: string;
    }
  ): Promise<Complaint> {
    const res = await api.post(`/complaints/${encodeURIComponent(id)}/assign`, payload);
    return res.data.data.complaint;
  },
};

export default complaintService;
