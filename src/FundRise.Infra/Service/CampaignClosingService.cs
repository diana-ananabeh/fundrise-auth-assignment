using FundRise.Core.Constants;
using FundRise.Core.Enums;
using FundRise.Core.Repository;
using FundRise.Core.Service;
using Microsoft.Extensions.Logging;

namespace FundRise.Infra.Service;

public class CampaignClosingService(
    ICampaignClosingRepository repository,
    INotificationService notificationService,
    IRefundQueue refundQueue,
    ILogger<CampaignClosingService> logger) : ICampaignClosingService
{
    public async Task CloseEndedCampaignsAsync(CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var endedCampaigns = await repository.GetEndedLiveCampaignsAsync(now, ct);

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

        await repository.SaveChangesAsync(ct);

        foreach (var (id, _, _) in failedCampaigns)
        {
            try
            {
                await refundQueue.EnqueueCampaignRefundsAsync(id, ct);
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Failed to enqueue refunds for failed campaign {CampaignId}.", id);
            }
        }

        Dictionary<int, List<int>> recipientsByCampaign;
        try
        {
            var allClosedIds = endedCampaigns.Select(c => c.Id);
            recipientsByCampaign = await repository.GetRecipientIdsByCampaignAsync(allClosedIds, ct);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Failed to load recipients for closed campaign notifications.");
            recipientsByCampaign = [];
        }

        foreach (var (id, ownerId, title) in failedCampaigns)
        {
            await NotifyAsync(
                id,
                ownerId,
                recipientsByCampaign,
                "Campaign ended without reaching goal",
                $"Campaign \"{title}\" has ended and been marked as Failed.",
                ct);
        }

        foreach (var (id, ownerId, title) in successfulCampaigns)
        {
            await NotifyAsync(
                id,
                ownerId,
                recipientsByCampaign,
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

    private async Task NotifyAsync(
        int campaignId,
        int ownerId,
        Dictionary<int, List<int>> recipientsByCampaign,
        string title,
        string message,
        CancellationToken ct)
    {
        try
        {
            var baseRecipients = recipientsByCampaign.TryGetValue(campaignId, out var ids)
                ? ids
                : Enumerable.Empty<int>();

            var recipientIds = baseRecipients
                .Append(ownerId)
                .Distinct();

            await notificationService.NotifyManyAsync(
                recipientIds,
                title,
                message,
                NotificationLinks.Campaign(campaignId),
                ct);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Failed to send closing notifications for campaign {CampaignId}.", campaignId);
        }
    }
}
