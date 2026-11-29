using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Social;
using FundRise.Core.Entities;
using FundRise.Core.Enums;

namespace FundRise.Core.Repository;

public interface ICampaignFollowerRepository
{
    Task<CampaignStatus?> GetCampaignStatusAsync(int campaignId, CancellationToken ct = default);
    Task<(int OwnerId, CampaignStatus Status, string Title)?> GetCampaignSummaryAsync(
        int campaignId,
        CancellationToken ct = default);
    Task<bool> ExistsAsync(int campaignId, int userId, CancellationToken ct = default);
    Task AddAsync(CampaignFollower follower, CancellationToken ct = default);
    Task<bool> RemoveAsync(int campaignId, int userId, CancellationToken ct = default);
    Task<PagedResult<FollowedCampaignDto>> GetFollowedCampaignsAsync(
        int userId,
        int page,
        int pageSize,
        CancellationToken ct = default);
}