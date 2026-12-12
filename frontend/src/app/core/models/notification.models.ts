/**
 * FundRise.Core.DTOs.Notifications.NotificationDto
 * (NotificationResponse in FE-08 naming)
 */
export interface NotificationResponse {
  id: number;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string; // ISO DateTime
}

/**
 * FundRise.Core.DTOs.Notifications.UnreadCountDto
 * (UnreadCountResponse in FE-08 naming)
 */
export interface UnreadCountResponse {
  unreadCount: number;
}
