using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Social;
using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Core.Exceptions;
using FundRise.Core.Mappings;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Core.Service;
using Microsoft.Extensions.Logging;

namespace FundRise.Infra.Service;

public class FollowService(
    ICampaignFollowerRepository followerRepository,
    ICurrentUser currentUser,
    INotificationService notificationService,
    ILogger<FollowService> logger) : IFollowService
{
    public async Task<FollowCampaignResponse> FollowAsync(int campaignId, CancellationToken ct = default)
    {
        var campaign = await followerRepository.GetCampaignSummaryAsync(campaignId, ct)
            ?? throw new NotFoundException($"Campaign {campaignId} was not found.");

        if (campaign.Status is CampaignStatus.Draft or CampaignStatus.PendingReview or CampaignStatus.Rejected)
            throw new BadRequestException("You cannot follow a campaign that is not public yet.");

        var userId = currentUser.Id;

        if (await followerRepository.ExistsAsync(campaignId, userId, ct))
            throw new ConflictException("You are already following this campaign.");

        var follower = new CampaignFollower
        {
            CampaignId = campaignId,
            UserId = userId,
            FollowedAt = DateTime.UtcNow
        };

        await followerRepository.AddAsync(follower, ct);

        if (campaign.OwnerId != userId)
        {
            try
            {
                await notificationService.NotifyAsync(
                    campaign.OwnerId,
                    "New campaign follower",
                    $"A user started following your campaign \"{campaign.Title}\".",
                    $"/campaigns/{campaignId}",
                    ct);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogWarning(ex,
                    "Failed to send follow notification for campaign {CampaignId} to owner {OwnerId}.",
                    campaignId,
                    campaign.OwnerId);
            }
        }

        return follower.ToFollowResponse();
    }

    public async Task UnfollowAsync(int campaignId, CancellationToken ct = default)
    {
        var removed = await followerRepository.RemoveAsync(campaignId, currentUser.Id, ct);

        if (!removed)
            throw new NotFoundException("Follow relationship not found.");
    }

    public async Task<PagedResult<FollowedCampaignDto>> GetMyFollowedCampaignsAsync(
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        return await followerRepository.GetFollowedCampaignsAsync(
            currentUser.Id,
            page,
            pageSize,
            ct);
    }
}
