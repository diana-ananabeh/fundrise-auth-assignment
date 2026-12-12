using FundRise.Core.Constants;
using FundRise.Core.Repository;
using FundRise.Core.Service;
using Microsoft.Extensions.Logging;

namespace FundRise.Infra.Service;

public class EndingSoonService(
    IEndingSoonRepository repository,
    INotificationService notificationService,
    ILogger<EndingSoonService> logger) : IEndingSoonService
{
    public async Task NotifyFollowersOfEndingCampaignsAsync(CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var from = now.AddHours(CampaignListRules.EndingSoonNotifyFromHours);
        var to = now.AddHours(CampaignListRules.EndingSoonHours);

        var campaigns = await repository.GetLiveCampaignsEndingWithinAsync(from, to, ct);
        if (campaigns.Count == 0)
        {
            logger.LogInformation(
                "[JOB] EndingSoon: no live campaigns ending between {From} and {To}.", from, to);
            return;
        }

        // No try/catch here: if the database fails, the exception must reach Hangfire
        // so the job is shown as Failed instead of a fake "Succeeded".
        var followersByCampaign = await repository.GetFollowerIdsByCampaignAsync(
            campaigns.Select(c => c.Id), ct);

        var failedCampaignIds = new List<int>();

        foreach (var (id, title, endDate) in campaigns)
        {
            if (!followersByCampaign.TryGetValue(id, out var followerIds) || followerIds.Count == 0)
                continue;

            try
            {
                var hoursLeft = Math.Max(1, (int)Math.Ceiling((endDate - now).TotalHours));
                await notificationService.NotifyManyAsync(
                    followerIds,
                    $"Ending soon: {title}",
                    $"Campaign \"{title}\" ends in about {hoursLeft} hours. Don't miss your chance to support it!",
                    NotificationLinks.Campaign(id),
                    ct);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                // One bad campaign must not stop the others.
                logger.LogError(ex, "[JOB] EndingSoon: failed to notify followers for campaign {CampaignId}.", id);
                failedCampaignIds.Add(id);
            }
        }

        logger.LogInformation(
            "[JOB] EndingSoon: processed {Count} campaigns, {Failed} failed, at {Time}.",
            campaigns.Count, failedCampaignIds.Count, now);

        // Tell Hangfire the run was not fully successful.
        if (failedCampaignIds.Count > 0)
            throw new InvalidOperationException(
                $"EndingSoon failed for campaign ids: {string.Join(", ", failedCampaignIds)}.");
    }
}