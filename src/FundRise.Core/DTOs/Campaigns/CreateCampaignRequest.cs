namespace FundRise.Core.DTOs.Campaigns;

public record CreateCampaignRequest(
    string Title,
    string Summary,
    string Story,
    int CategoryId,
    decimal Goal,
    int DurationDays,
    string? CoverImageUrl
);
