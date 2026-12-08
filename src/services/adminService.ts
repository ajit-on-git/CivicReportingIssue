import api from './api';
import type { AnalyticsSummary, DepartmentSummary, FeedbackRecord, User } from '../types';

export const adminService = {
  async getDashboard(): Promise<AnalyticsSummary> {
    const res = await api.get('/admin/dashboard');
    return res.data.data;
  },

  async getAnalytics(): Promise<AnalyticsSummary> {
    const res = await api.get('/admin/analytics');
    return res.data.data;
  },

  async getWorkers(departmentId?: string): Promise<User[]> {
    const res = await api.get('/admin/workers', {
      params: departmentId ? { departmentId } : undefined,
    });
    return res.data.data.workers;
  },

  async createWorker(payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    departmentId: string;
  }): Promise<User> {
    const res = await api.post('/admin/workers', payload);
    return res.data.data.worker;
  },

  async getDepartments(): Promise<{
    departments: DepartmentSummary[];
    availableCategories: string[];
  }> {
    const res = await api.get('/admin/departments');
    return res.data.data;
  },

  async createDepartment(payload: {
    name: string;
    description: string;
    categories: string[];
  }): Promise<DepartmentSummary> {
    const res = await api.post('/admin/departments', payload);
    return res.data.data.department;
  },

  async getAllFeedback(): Promise<FeedbackRecord[]> {
    const res = await api.get('/admin/feedback');
    return res.data.data.feedbacks;
  },
};

export default adminService;
