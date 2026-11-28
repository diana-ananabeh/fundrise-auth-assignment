using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Notifications;

namespace FundRise.Core.Service;

public interface INotificationQueryService
{
    Task<PagedResult<NotificationDto>> GetMyNotificationsAsync(
        int page,
        int pageSize,
        bool unreadOnly,
        CancellationToken ct = default);

    Task<UnreadCountDto> GetUnreadCountAsync(CancellationToken ct = default);

    Task MarkAsReadAsync(int id, CancellationToken ct = default);

    Task MarkAllAsReadAsync(CancellationToken ct = default);
}
