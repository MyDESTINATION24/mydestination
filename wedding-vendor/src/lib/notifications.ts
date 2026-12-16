import { listOf, req } from './api';

/**
 * Wedding alerts are stored with `userId` and served by /users/notifications.
 * The website's bell asks /notifications, a different collection layout that
 * never holds them.
 */
export type Note = { _id: string; title: string; body?: string; message?: string; isRead?: boolean; createdAt?: string; data?: any; type?: string };

export const fetchNotifications = async (): Promise<Note[]> => listOf(await req.get('/users/notifications', { params: { page: 1, limit: 50 } }), 'notifications');
export const markAllRead = () => req.put('/users/notifications/read-all');
export const deleteNotes = (ids: string[]) => req.delete('/users/notifications', { data: { ids } });
