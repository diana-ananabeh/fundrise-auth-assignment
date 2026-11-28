using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Notifications;
using FundRise.Core.Entities;
using FundRise.Core.Exceptions;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Core.Service;

namespace FundRise.Infra.Service;

public class NotificationService(
    INotificationRepository notificationRepository,
    ICurrentUser currentUser) : INotificationService, INotificationQueryService
{
    public async Task NotifyAsync(
        int userId,
        string title,
        string message,
        string? link = null,
        CancellationToken cancellationToken = default)
    {
        var notification = new Notification
        {
            UserId = userId,
            Title = title,
            Message = message,
            Link = link,
            IsRead = false,
            CreatedAt = DateTime.UtcNow
        };

        await notificationRepository.AddAsync(notification, cancellationToken);
    }

    public async Task NotifyManyAsync(
        IEnumerable<int> userIds,
        string title,
        string message,
        string? link = null,
        CancellationToken cancellationToken = default)
    {
        var distinctUserIds = userIds.Distinct().ToList();
        if (distinctUserIds.Count == 0)
            return;

        var now = DateTime.UtcNow;
        var notifications = distinctUserIds.Select(userId => new Notification
        {
            UserId = userId,
            Title = title,
            Message = message,
            Link = link,
            IsRead = false,
            CreatedAt = now
        });

        await notificationRepository.AddRangeAsync(notifications, cancellationToken);
    }

    public async Task NotifyAdminsAsync(
        string title,
        string message,
        string? link = null,
        CancellationToken cancellationToken = default)
    {
        var adminIds = await notificationRepository.GetActiveAdminIdsAsync(cancellationToken);
        await NotifyManyAsync(adminIds, title, message, link, cancellationToken);
    }

    public async Task<PagedResult<NotificationDto>> GetMyNotificationsAsync(
        int page,
        int pageSize,
        bool unreadOnly,
        CancellationToken ct = default)
    {
        return await notificationRepository.GetUserNotificationsAsync(
            currentUser.Id,
            page,
            pageSize,
            unreadOnly,
            ct);
    }

    public async Task<UnreadCountDto> GetUnreadCountAsync(CancellationToken ct = default)
    {
        var count = await notificationRepository.GetUnreadCountAsync(currentUser.Id, ct);
        return new UnreadCountDto(count);
    }

    public async Task MarkAsReadAsync(int id, CancellationToken ct = default)
    {
        var notification = await notificationRepository.GetByIdAsync(id, ct)
            ?? throw new NotFoundException($"Notification {id} was not found.");

        if (notification.UserId != currentUser.Id)
            throw new ForbiddenException("You cannot mark someone else's notification as read.");

        if (!notification.IsRead)
        {
            notification.IsRead = true;
            await notificationRepository.SaveChangesAsync(ct);
        }
    }

    public async Task MarkAllAsReadAsync(CancellationToken ct = default)
    {
        await notificationRepository.MarkAllAsReadAsync(currentUser.Id, ct);
    }
}
