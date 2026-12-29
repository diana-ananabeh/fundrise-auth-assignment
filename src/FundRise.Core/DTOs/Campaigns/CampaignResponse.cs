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
    DateTime CreatedAt,
    DateTime? SubmittedAt,
    DateTime? LaunchedAt,
    DateTime? EndDate,
    string? DecisionReason,
    decimal RaisedAmount = 0m,
    int BackersCount = 0,
    string? CategoryName = null)
{
    public decimal PercentFunded => Goal > 0 ? Math.Round(RaisedAmount / Goal * 100m, 1) : 0m;
}