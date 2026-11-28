using Microsoft.Extensions.Logging;

namespace FundRise.Infra.Jobs;

// PLACEHOLDER (JOB-01). The real work is written in JOB-02 (Diana):
// followers of campaigns ending in the next 48 hours get a notification.
public class EndingSoonJob(ILogger<EndingSoonJob> logger)
{
    public Task RunAsync()
    {
        logger.LogInformation("[JOB] EndingSoon ran at {Time} (placeholder).", DateTime.UtcNow);
        return Task.CompletedTask;
    }
}
