using FundRise.Core.Constants;
using FundRise.Core.DTOs.Social;
using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Notifications;
using FundRise.Core.Entities;
using FundRise.Core.Repository;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Infra.Repository;

public class EfNotificationRepository(AppDbContext db) : INotificationRepository
{
    public async Task AddAsync(Notification notification, CancellationToken ct = default)
    {
        await db.Notifications.AddAsync(notification, ct);
        await db.SaveChangesAsync(ct);
    }

    public async Task AddRangeAsync(IEnumerable<Notification> notifications, CancellationToken ct = default)
    {
        await db.Notifications.AddRangeAsync(notifications, ct);
        await db.SaveChangesAsync(ct);
    }

    public async Task<List<int>> GetActiveAdminIdsAsync(CancellationToken ct = default)
    {
        return await db.Users
            .AsNoTracking()
            .Where(u => u.IsActive && u.Role != null && u.Role.Name == Roles.Admin)
            .Select(u => u.Id)
            .ToListAsync(ct);
    }

    public async Task<List<NotificationRecipientDto>> GetRecipientsAsync(
        List<int> userIds,
        CancellationToken ct = default)
    {
        return await db.Users
            .AsNoTracking()
            .Where(u => u.IsActive && userIds.Contains(u.Id))
            .Select(u => new NotificationRecipientDto(u.Id, u.FullName, u.Email))
            .ToListAsync(ct);
    }

    public async Task<PagedResult<NotificationDto>> GetUserNotificationsAsync(
        int userId,
        int page,
        int pageSize,
        bool unreadOnly,
        CancellationToken ct = default)
    {
        var query = db.Notifications
            .AsNoTracking()
            .Where(n => n.UserId == userId);

        if (unreadOnly)
            query = query.Where(n => !n.IsRead);

        var totalCount = await query.CountAsync(ct);

        var items = await query
            .OrderByDescending(n => n.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(n => new NotificationDto(
                n.Id,
                n.Title,
                n.Message,
                n.Link,
                n.IsRead,
                n.CreatedAt))
            .ToListAsync(ct);

        return new PagedResult<NotificationDto>(items, totalCount, page, pageSize);
    }

    public async Task<int> GetUnreadCountAsync(int userId, CancellationToken ct = default)
    {
        return await db.Notifications
            .AsNoTracking()
            .CountAsync(n => n.UserId == userId && !n.IsRead, ct);
    }

    public async Task<Notification?> GetByIdAsync(int id, CancellationToken ct = default)
    {
        return await db.Notifications
            .FirstOrDefaultAsync(n => n.Id == id, ct);
    }

    public async Task SaveChangesAsync(CancellationToken ct = default)
    {
        await db.SaveChangesAsync(ct);
    }

    public async Task MarkAllAsReadAsync(int userId, CancellationToken ct = default)
    {
        await db.Notifications
            .Where(n => n.UserId == userId && !n.IsRead)
            .ExecuteUpdateAsync(s => s.SetProperty(n => n.IsRead, true), ct);
    }
}