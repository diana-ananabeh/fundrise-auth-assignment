using FundRise.Core.Service;
using Microsoft.Extensions.Logging;

namespace FundRise.Infra.Stubs;

// TEMPORARY (FND-05). Replaced by the real NotificationService in FR-23 / FR-24.
public class StubNotificationService(ILogger<StubNotificationService> logger) : INotificationService
{
    public Task NotifyAsync(int userId, string title, string message, string? link = null,
        CancellationToken cancellationToken = default)
    {
        logger.LogInformation("[STUB] Notify user {UserId}: {Title} - {Message} ({Link})",
            userId, title, message, link);
        return Task.CompletedTask;
    }

    public Task NotifyManyAsync(IEnumerable<int> userIds, string title, string message, string? link = null,
        CancellationToken cancellationToken = default)
    {
        logger.LogInformation("[STUB] Notify {Count} users: {Title} - {Message} ({Link})",
            userIds.Count(), title, message, link);
        return Task.CompletedTask;
    }

    public Task NotifyAdminsAsync(string title, string message, string? link = null,
        CancellationToken cancellationToken = default)
    {
        logger.LogInformation("[STUB] Notify admins: {Title} - {Message} ({Link})",
            title, message, link);
        return Task.CompletedTask;
    }
}
