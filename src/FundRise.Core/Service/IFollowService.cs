using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Social;

namespace FundRise.Core.Service;

public interface IFollowService
{
    Task<FollowCampaignResponse> FollowAsync(int campaignId, CancellationToken ct = default);
    Task UnfollowAsync(int campaignId, CancellationToken ct = default);
    Task<PagedResult<FollowedCampaignDto>> GetMyFollowedCampaignsAsync(
        int page,
        int pageSize,
        CancellationToken ct = default);
}