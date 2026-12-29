namespace FundRise.Core.DTOs.Dashboard;

public record AdminDashboardKpiResponse(
    int LiveCampaigns,
    decimal RaisedThisMonth,
    decimal SuccessRate,
    int BackersThisMonth
);