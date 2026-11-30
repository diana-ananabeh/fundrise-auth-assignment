using FundRise.Core.Enums;
using FundRise.Core.Service;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace FundRise.Infra.Jobs;

public class CloseEndedCampaignsJob(
    AppDbContext db,
    INotificationService notificationService,
    IRefundQueue refundQueue,
    ILogger<CloseEndedCampaignsJob> logger) : ICampaignClosingJob
{
    public Task RunAsync() => CloseEndedCampaignsAsync();

    public async Task CloseEndedCampaignsAsync(CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;

        var endedCampaigns = await db.Campaigns
            .Where(c => c.Status == CampaignStatus.Live && c.EndDate <= now)
            .ToListAsync(ct);

        if (endedCampaigns.Count == 0)
        {
            logger.LogInformation("[JOB] CloseEndedCampaigns: no ended live campaigns at {Time}.", now);
            return;
        }

        var failedCampaigns = new List<(int Id, int OwnerId, string Title)>();
        var successfulCampaigns = new List<(int Id, int OwnerId, string Title)>();

        foreach (var campaign in endedCampaigns)
        {
            campaign.ClosedAt = now;

            if (campaign.RaisedAmount >= campaign.Goal)
            {
                campaign.Status = CampaignStatus.Successful;
                successfulCampaigns.Add((campaign.Id, campaign.OwnerId, campaign.Title));
            }
            else
            {
                campaign.Status = CampaignStatus.Failed;
                failedCampaigns.Add((campaign.Id, campaign.OwnerId, campaign.Title));
            }
        }

        await db.SaveChangesAsync(ct);

        foreach (var (id, ownerId, title) in failedCampaigns)
        {
            await refundQueue.EnqueueCampaignRefundsAsync(id, ct);
            await NotifyCampaignClosedAsync(
                id,
                ownerId,
                "Campaign ended without reaching goal",
                $"Campaign \"{title}\" has ended and been marked as Failed. Paid pledges are queued for refund.",
                ct);
        }

        foreach (var (id, ownerId, title) in successfulCampaigns)
        {
            await NotifyCampaignClosedAsync(
                id,
                ownerId,
                "Campaign succeeded!",
                $"Campaign \"{title}\" has ended and reached its goal! It is now Successful.",
                ct);
        }

        logger.LogInformation(
            "[JOB] CloseEndedCampaigns: closed {SuccessCount} successful and {FailedCount} failed campaigns at {Time}.",
            successfulCampaigns.Count,
            failedCampaigns.Count,
            now);
    }

    private async Task NotifyCampaignClosedAsync(
        int campaignId,
        int ownerId,
        string title,
        string message,
        CancellationToken ct)
    {
        try
        {
            var followerIds = await db.CampaignFollowers
                .AsNoTracking()
                .Where(f => f.CampaignId == campaignId)
                .Select(f => f.UserId)
                .ToListAsync(ct);

            var paidBackerIds = await db.Pledges
                .AsNoTracking()
                .Where(p => p.CampaignId == campaignId && p.Status == PledgeStatus.Paid)
                .Select(p => p.BackerId)
                .ToListAsync(ct);

            var recipientIds = followerIds
                .Concat(paidBackerIds)
                .Append(ownerId)
                .Distinct();

            await notificationService.NotifyManyAsync(
                recipientIds,
                title,
                message,
                $"/campaigns/{campaignId}",
                ct);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Failed to send closing notifications for campaign {CampaignId}.", campaignId);
        }
    }
}
