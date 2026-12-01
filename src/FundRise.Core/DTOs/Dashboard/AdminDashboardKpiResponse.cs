namespace FundRise.Core.DTOs.Dashboard;

public class AdminDashboardKpiResponse
{
    public int LiveCampaigns { get; set; }

    public decimal RaisedThisMonth { get; set; }

    public decimal SuccessRate { get; set; }

    public int BackersThisMonth { get; set; }
}