using Microsoft.Extensions.Logging;

namespace FundRise.Infra.Jobs;

// PLACEHOLDER (JOB-01). The real work is written in FR-20 (Diana):
// Live campaigns past their end date become Successful or Failed.
public class CloseEndedCampaignsJob(ILogger<CloseEndedCampaignsJob> logger)
{
    public Task RunAsync()
    {
        logger.LogInformation("[JOB] CloseEndedCampaigns ran at {Time} (placeholder).", DateTime.UtcNow);
        return Task.CompletedTask;
    }
}
