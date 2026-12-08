import dbAdapter from '../services/dbAdapter.js';
import { getNotificationDeliveryStatus } from '../services/notificationService.js';
import { AppError } from '../middleware/errorMiddleware.js';

export async function getMyNotifications(req, res, next) {
  try {
    const result = await dbAdapter.listNotificationsForUser(req.user._id, req.query.limit || 30);
    res.json({
      success: true,
      message: 'Notifications retrieved.',
      data: {
        ...result,
        deliveryStatus: getNotificationDeliveryStatus(),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationRead(req, res, next) {
  try {
    const updated = await dbAdapter.markNotificationRead(req.params.id, req.user._id);
    if (!updated) {
      return next(new AppError('Notification not found.', 404));
    }
    res.json({
      success: true,
      message: 'Notification marked as read.',
      data: { notification: updated },
    });
  } catch (err) {
    next(err);
  }
}

export async function markAllNotificationsRead(req, res, next) {
  try {
    await dbAdapter.markAllNotificationsRead(req.user._id);
    res.json({
      success: true,
      message: 'All notifications marked as read.',
    });
  } catch (err) {
    next(err);
  }
}
