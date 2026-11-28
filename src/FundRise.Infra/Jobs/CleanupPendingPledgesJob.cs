using Microsoft.Extensions.Logging;

namespace FundRise.Infra.Jobs;

// PLACEHOLDER (JOB-01). The real work is written in JOB-03 (Diana):
// pledges still Pending after 24 hours become Failed and release their tier place.
public class CleanupPendingPledgesJob(ILogger<CleanupPendingPledgesJob> logger)
{
    public Task RunAsync()
    {
        logger.LogInformation("[JOB] CleanupPendingPledges ran at {Time} (placeholder).", DateTime.UtcNow);
        return Task.CompletedTask;
    }
}
