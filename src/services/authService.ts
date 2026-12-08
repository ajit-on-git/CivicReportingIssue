import api, { setInMemoryAuthToken } from './api';
import type { User } from '../types';

function assertAuthPayload(res: { data?: { data?: { user?: User; token?: string }; message?: string } }) {
  const payload = res?.data?.data;
  if (!payload || !payload.user || !payload.token) {
    throw new Error(
      res?.data?.message || 'Unexpected server response. Please refresh the page and try again.'
    );
  }
  return payload as { user: User; token: string };
}

export const authService = {
  async getSetupStatus(): Promise<{ adminSetupRequired: boolean }> {
    const res = await api.get('/auth/setup-status');
    return res.data?.data ?? { adminSetupRequired: false };
  },

  async setupInitialAdmin(payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
  }): Promise<{ user: User; token: string }> {
    const res = await api.post('/auth/setup-admin', payload);
    const data = assertAuthPayload(res);
    setInMemoryAuthToken(data.token);
    return data;
  },

  async register(payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    address?: string;
  }): Promise<{ user: User; token: string }> {
    const res = await api.post('/auth/register', payload);
    const data = assertAuthPayload(res);
    setInMemoryAuthToken(data.token);
    return data;
  },

  async login(payload: { email: string; password: string }): Promise<{ user: User; token: string }> {
    const res = await api.post('/auth/login', payload);
    const data = assertAuthPayload(res);
    setInMemoryAuthToken(data.token);
    return data;
  },

  async logout(): Promise<void> {
    await api.post('/auth/logout');
    setInMemoryAuthToken(null);
  },

  async getMe(): Promise<User> {
    const res = await api.get('/auth/me');
    if (!res.data?.data?.user) {
      throw new Error('Not authenticated');
    }
    return res.data.data.user;
  },

  async updateProfile(payload: { name: string; phone: string; address: string }): Promise<User> {
    const res = await api.patch('/auth/profile', payload);
    if (!res.data?.data?.user) {
      throw new Error(res.data?.message || 'Failed to update profile.');
    }
    return res.data.data.user;
  },
};

export default authService;
