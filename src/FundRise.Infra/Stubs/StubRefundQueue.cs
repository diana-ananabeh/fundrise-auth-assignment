using FundRise.Core.Service;
using Microsoft.Extensions.Logging;

namespace FundRise.Infra.Stubs;

// TEMPORARY (FND-05). Replaced by the Hangfire-based RefundQueue in FR-21 / JOB-01.
public class StubRefundQueue(ILogger<StubRefundQueue> logger) : IRefundQueue
{
    public Task EnqueueCampaignRefundsAsync(int campaignId, CancellationToken cancellationToken = default)
    {
        // Warning, not Information: money is NOT refunded yet, and we want that to stand out in the log.
        logger.LogWarning("[STUB] Refunds for campaign {CampaignId} were requested but NOT queued (stub).",
            campaignId);
        return Task.CompletedTask;
    }
}
