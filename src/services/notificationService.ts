import api from './api';
import type { NotificationItem } from '../types';

export interface NotificationsResponse {
  items: NotificationItem[];
  unreadCount: number;
  deliveryStatus?: {
    inAppEnabled: boolean;
  };
}

export const notificationService = {
  async getNotifications(limit = 30): Promise<NotificationsResponse> {
    const res = await api.get('/notifications', { params: { limit } });
    return res.data.data;
  },

  async markRead(id: string): Promise<NotificationItem> {
    const res = await api.patch(`/notifications/${encodeURIComponent(id)}/read`);
    return res.data.data.notification;
  },

  async markAllRead(): Promise<void> {
    await api.patch('/notifications/read-all');
  },
};

export default notificationService;
