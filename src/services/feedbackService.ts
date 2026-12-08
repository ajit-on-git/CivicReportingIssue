import api from './api';
import type { FeedbackRecord } from '../types';

export const feedbackService = {
  async submitFeedback(payload: {
    complaintId: string;
    rating: number;
    comment: string;
  }): Promise<FeedbackRecord> {
    const res = await api.post('/feedback', payload);
    return res.data.data.feedback;
  },

  async getByComplaint(complaintId: string): Promise<FeedbackRecord | null> {
    const res = await api.get(`/feedback/${encodeURIComponent(complaintId)}`);
    return res.data.data.feedback;
  },
};

export default feedbackService;
