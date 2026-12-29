using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Notifications;
using FundRise.Core.Entities;
using FundRise.Core.Exceptions;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Core.Service;
using FundRise.Infra.Email;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace FundRise.Infra.Service;

public class NotificationService(
    INotificationRepository notificationRepository,
    ICurrentUser currentUser,
    IEmailSender emailSender,
    IOptions<SmtpSettings> smtpOptions,
    ILogger<NotificationService> logger) : INotificationService, INotificationQueryService
{
    private readonly SmtpSettings _smtpSettings = smtpOptions.Value;

    public async Task NotifyAsync(
        int userId, string title, string message, string? link = null,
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
        await SendEmailsAsync([userId], title, message, link, cancellationToken);
    }

    public async Task NotifyManyAsync(
        IEnumerable<int> userIds, string title, string message, string? link = null,
        CancellationToken cancellationToken = default)
    {
        var distinctUserIds = userIds.Distinct().ToList();
        if (distinctUserIds.Count == 0) return;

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
        await SendEmailsAsync(distinctUserIds, title, message, link, cancellationToken);
    }

    public async Task NotifyAdminsAsync(
        string title, string message, string? link = null,
        CancellationToken cancellationToken = default)
    {
        var adminIds = await notificationRepository.GetActiveAdminIdsAsync(cancellationToken);
        await NotifyManyAsync(adminIds, title, message, link, cancellationToken);
    }

    public async Task<PagedResult<NotificationDto>> GetMyNotificationsAsync(
        int page, int pageSize, bool unreadOnly, CancellationToken ct = default)
    {
        return await notificationRepository.GetUserNotificationsAsync(
            currentUser.Id, page, pageSize, unreadOnly, ct);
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

    private async Task SendEmailsAsync(
        List<int> userIds,
        string title,
        string message,
        string? link,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(_smtpSettings.Host))
        {
            logger.LogWarning("SMTP Host is not configured; skipping email notifications.");
            return;
        }

        try
        {
            // ONE query for all recipients (no query inside a loop)
            var recipients = await notificationRepository.GetRecipientsAsync(userIds, ct);

            foreach (var recipient in recipients)
            {
                try
                {
                    var email = EmailTemplateBuilder.Build(
                        recipient.Email,
                        recipient.FullName,
                        title,
                        message,
                        link,
                        _smtpSettings.PublicBaseUrl);

                    await emailSender.SendAsync(email.ToEmail, email.Subject, email.HtmlBody, ct);
                }
                catch (Exception ex) when (ex is not OperationCanceledException)
                {
                    // The in-app notification is already saved.
                    // Any email/template failure must not break the caller.
                    logger.LogWarning(ex,
                        "Email to user {UserId} failed; in-app notification was saved.",
                        recipient.UserId);
                }
            }
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex,
                "Failed to load recipients for email batch; in-app notifications were saved.");
        }
    }
}