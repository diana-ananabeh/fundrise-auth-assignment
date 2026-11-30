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
    ILogger<CloseEndedCampaignsJob> logger)
{
    public async Task RunAsync()
    {
        var now = DateTime.UtcNow;

        var endedCampaigns = await db.Campaigns
            .Where(c => c.Status == CampaignStatus.Live && c.EndDate <= now)
            .ToListAsync();

        if (endedCampaigns.Count == 0)
        {
            logger.LogInformation("[JOB] CloseEndedCampaigns: no ended live campaigns at {Time}.", now);
            return;
        }

        var failedCampaigns = new List<(int Id, int OwnerId, string Title)>();
        var successfulCampaigns = new List<(int Id, int OwnerId, string Title)>();

        foreach (var campaign in endedCampaigns)
        {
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

        await db.SaveChangesAsync();

        foreach (var (id, ownerId, title) in failedCampaigns)
        {
            await refundQueue.EnqueueCampaignRefundsAsync(id);

            try
            {
                await notificationService.NotifyAsync(
                    ownerId,
                    "Campaign ended without reaching goal",
                    $"Your campaign \"{title}\" has ended and been marked as Failed. Paid pledges are queued for refund.",
                    $"/campaigns/{id}");
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Failed to notify owner {OwnerId} for failed campaign {CampaignId}.", ownerId, id);
            }
        }

        foreach (var (id, ownerId, title) in successfulCampaigns)
        {
            try
            {
                await notificationService.NotifyAsync(
                    ownerId,
                    "Campaign succeeded!",
                    $"Congratulations! Your campaign \"{title}\" reached its goal and is now Successful.",
                    $"/campaigns/{id}");
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Failed to notify owner {OwnerId} for successful campaign {CampaignId}.", ownerId, id);
            }
        }

        logger.LogInformation(
            "[JOB] CloseEndedCampaigns: closed {SuccessCount} successful and {FailedCount} failed campaigns at {Time}.",
            successfulCampaigns.Count,
            failedCampaigns.Count,
            now);
    }
}
