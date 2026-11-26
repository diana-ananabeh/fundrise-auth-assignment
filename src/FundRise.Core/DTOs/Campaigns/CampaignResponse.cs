using FundRise.Core.Enums;

namespace FundRise.Core.DTOs.Campaigns;

public record CampaignResponse(
    int Id,
    string Title,
    string Summary,
    string Story,
    int CategoryId,
    decimal Goal,
    int DurationDays,
    string? CoverImageUrl,
    CampaignStatus Status,
    DateTime CreatedAt
);
