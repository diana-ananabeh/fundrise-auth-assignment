namespace FundRise.Core.DTOs.OwnerDashboard;

public record OwnerDailyRaisedResponse(
    int CampaignId,
    string CampaignTitle,
    List<DailyRaisedPointResponse> Days);
