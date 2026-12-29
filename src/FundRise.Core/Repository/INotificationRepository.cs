using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Social;
using FundRise.Core.DTOs.Notifications;
using FundRise.Core.Entities;

namespace FundRise.Core.Repository;

public interface INotificationRepository
{
    Task AddAsync(Notification notification, CancellationToken ct = default);
    
    Task AddRangeAsync(IEnumerable<Notification> notifications, CancellationToken ct = default);
    Task<List<int>> GetActiveAdminIdsAsync(CancellationToken ct = default);
    Task<List<NotificationRecipientDto>> GetRecipientsAsync(List<int> userIds, CancellationToken ct = default);
    Task<PagedResult<NotificationDto>> GetUserNotificationsAsync(
        int userId,
        int page,
        int pageSize,
        bool unreadOnly,
        CancellationToken ct = default);
    Task<int> GetUnreadCountAsync(int userId, CancellationToken ct = default);
    Task<Notification?> GetByIdAsync(int id, CancellationToken ct = default);
    Task SaveChangesAsync(CancellationToken ct = default);
    Task MarkAllAsReadAsync(int userId, CancellationToken ct = default);
}
