namespace FundRise.Core.DTOs.Dashboard;

public record CampaignFundingResponse(
    int CampaignId,
    string Title,
    decimal Goal,
    decimal RaisedAmount,
    decimal PercentFunded,
    DateTime EndDate);
