using FundRise.Core.Service;
using Hangfire;

namespace FundRise.Infra.Jobs;

// FR-21: The real IRefundQueue. It replaces the FND-05 stub that only logged.
// FR-20 and FR-22 call this after they have saved the campaign's new status.
public class HangfireRefundQueue(IBackgroundJobClient backgroundJobs) : IRefundQueue
{
    public Task EnqueueCampaignRefundsAsync(
        int campaignId,
        CancellationToken cancellationToken = default)
    {
        // Hangfire stores the job in PostgreSQL and a server thread runs it a moment later.
        // The token is not passed to the job: a job must finish its own work even if
        // the HTTP request that queued it is cancelled.
        backgroundJobs.Enqueue<RefundCampaignPledgesJob>(
            job => job.RunAsync(campaignId));

        return Task.CompletedTask;
    }
}
