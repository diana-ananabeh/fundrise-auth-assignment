namespace FundRise.Core.Service;

/// <summary>
/// The ONE entry point for telling a user that something happened (FR-23 and FR-24).
/// The real version saves an in-app Notification row AND sends the matching email
/// (through IEmailSender), so callers never call IEmailSender for events.
/// FND-05 ships a stub that only logs. FR-23 and FR-24 replace it.
/// </summary>
public interface INotificationService
{
    /// <summary>Notify one user.</summary>
    Task NotifyAsync(
        int userId,
        string title,
        string message,
        string? link = null,
        CancellationToken cancellationToken = default);

    /// <summary>Notify many users (followers, backers) with the same message.</summary>
    Task NotifyManyAsync(
        IEnumerable<int> userIds,
        string title,
        string message,
        string? link = null,
        CancellationToken cancellationToken = default);

    /// <summary>Notify every active Admin (for example when a campaign is submitted).</summary>
    Task NotifyAdminsAsync(
        string title,
        string message,
        string? link = null,
        CancellationToken cancellationToken = default);
}
