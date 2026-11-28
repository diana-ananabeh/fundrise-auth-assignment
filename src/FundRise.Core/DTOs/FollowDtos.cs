namespace FundRise.Core.DTOs.Social;

public record FollowCampaignResponse(
    int CampaignId,
    DateTime FollowedAt);

public record FollowedCampaignDto(
    int CampaignId,
    string Title,
    string Summary,
    decimal Goal,
    decimal RaisedAmount,
    int BackersCount,
    string? CoverImageUrl,
    string Status,
    DateTime? EndDate,
    DateTime FollowedAt);