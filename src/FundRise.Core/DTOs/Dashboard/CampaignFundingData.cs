namespace FundRise.Core.DTOs.Dashboard;

public record CampaignFundingData(
    int CampaignId,
    string Title,
    decimal Goal,
    decimal RaisedAmount,
    DateTime EndDate);
