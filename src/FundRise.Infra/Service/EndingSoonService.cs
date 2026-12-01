using FundRise.Core.Repository;
using FundRise.Core.Service;
using Microsoft.Extensions.Logging;
using FundRise.Core.Constants;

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

        Dictionary<int, List<int>> followersByCampaign;
        try
        {
            followersByCampaign = await repository.GetFollowerIdsByCampaignAsync(
                campaigns.Select(c => c.Id), ct);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "[JOB] EndingSoon: failed to load followers batch.");
            followersByCampaign = [];
        }

        foreach (var (id, title, endDate) in campaigns)
        {
            try
            {
                if (!followersByCampaign.TryGetValue(id, out var followerIds) || followerIds.Count == 0)
                    continue;

                var hoursLeft = Math.Max(1, (int)Math.Ceiling((endDate - now).TotalHours));
                await notificationService.NotifyManyAsync(
                    followerIds,
                    $"Ending soon: {title}",
                    $"Campaign \"{title}\" ends in about {hoursLeft} hours. Don't miss your chance to support it!",
                    $"/campaigns/{id}",
                    ct);
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "[JOB] EndingSoon: failed to notify followers for campaign {CampaignId}.", id);
            }
        }

        logger.LogInformation("[JOB] EndingSoon: processed {Count} campaigns at {Time}.", campaigns.Count, now);
    }
}
