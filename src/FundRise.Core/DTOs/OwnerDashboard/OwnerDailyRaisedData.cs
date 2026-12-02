namespace FundRise.Core.DTOs.OwnerDashboard;

public record OwnerDailyRaisedData(
    int CampaignId,
    string CampaignTitle,
    int Year,
    int Month,
    int Day,
    decimal AmountRaised);
