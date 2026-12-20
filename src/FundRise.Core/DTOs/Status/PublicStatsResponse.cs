namespace FundRise.Core.DTOs.Stats;

public record PublicStatsResponse(
    int PublicCampaigns,
    int LiveCampaigns,
    int SuccessfulCampaigns,
    decimal TotalRaised,
    int TotalBackers,
    decimal AverageFundedPercent);