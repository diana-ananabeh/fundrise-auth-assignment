using FundRise.Core.Service;
using Hangfire;

namespace FundRise.Infra.Jobs;

// FR-21: Fire-and-forget job (brief section 6.2). It is queued when a campaign
// becomes Failed or Cancelled, through IRefundQueue. The job only calls the
// service: the refund rules live in RefundService.
public class RefundCampaignPledgesJob(IRefundService refundService)
{
    // If RefundService throws (for example PayPal is down), Hangfire runs the job again.
    [AutomaticRetry(Attempts = 10)]
    public Task RunAsync(int campaignId)
    {
        return refundService.RefundCampaignPledgesAsync(campaignId);
    }
}
