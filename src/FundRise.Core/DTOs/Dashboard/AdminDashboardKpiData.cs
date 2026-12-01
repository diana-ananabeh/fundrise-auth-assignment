namespace FundRise.Core.DTOs.Dashboard;

public record AdminDashboardKpiData(
    int LiveCampaigns,
    decimal RaisedThisMonth,
    int SuccessfulCampaigns,
    int FailedCampaigns,
    int BackersThisMonth
);