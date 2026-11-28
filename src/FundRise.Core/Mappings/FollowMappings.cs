using FundRise.Core.DTOs.Social;
using FundRise.Core.Entities;

namespace FundRise.Core.Mappings;

public static class FollowMappings
{
    public static FollowCampaignResponse ToFollowResponse(this CampaignFollower follower) =>
        new(follower.CampaignId, follower.FollowedAt);
}