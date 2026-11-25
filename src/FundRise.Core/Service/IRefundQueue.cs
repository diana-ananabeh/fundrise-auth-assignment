namespace FundRise.Core.Service;

/// <summary>
/// Queues the refund of every Paid pledge of a campaign that Failed or was Cancelled
/// (FR-21, FR-22). The real version enqueues a Hangfire fire-and-forget job (JOB-01).
/// Call it AFTER the campaign status change has been saved, so the job
/// never runs before the database knows the campaign is Failed or Cancelled.
/// </summary>
public interface IRefundQueue
{
    Task EnqueueCampaignRefundsAsync(
        int campaignId,
        CancellationToken cancellationToken = default);
}
