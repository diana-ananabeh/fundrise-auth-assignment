using FundRise.Core.Service;
using Microsoft.Extensions.Logging;

namespace FundRise.Infra.Stubs;

// TEMPORARY (FND-05). Replaced by the real MailKit sender in FR-24.
public class StubEmailSender(ILogger<StubEmailSender> logger) : IEmailSender
{
    public Task SendAsync(string toEmail, string subject, string htmlBody,
        CancellationToken cancellationToken = default)
    {
        logger.LogInformation("[STUB] Email to {To}: {Subject}", toEmail, subject);
        return Task.CompletedTask;
    }
}
