import api from './api';
import type { Complaint, PaginationMeta } from '../types';

export const workerService = {
  async getTasks(params: {
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<{
    items: Complaint[];
    pagination: PaginationMeta;
    summary: {
      total: number;
      assigned: number;
      in_progress: number;
      resolved: number;
    };
  }> {
    const res = await api.get('/worker/tasks', { params });
    return res.data.data;
  },

  async startTask(id: string, remarks?: string): Promise<Complaint> {
    const res = await api.patch(`/worker/tasks/${encodeURIComponent(id)}/start`, { remarks });
    return res.data.data.complaint;
  },

  async resolveTask(id: string, formData: FormData): Promise<Complaint> {
    const res = await api.patch(`/worker/tasks/${encodeURIComponent(id)}/resolve`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data.complaint;
  },
};

export default workerService;
