namespace FundRise.Core.Service;

/// <summary>
/// Low-level: sends one email (FR-24). Feature code does NOT call this for events;
/// it calls INotificationService, whose real version uses this interface inside.
/// The real version uses MailKit and a test SMTP inbox, and throws
/// ExternalServiceException if the SMTP server fails.
/// </summary>
public interface IEmailSender
{
    Task SendAsync(
        string toEmail,
        string subject,
        string htmlBody,
        CancellationToken cancellationToken = default);
}
