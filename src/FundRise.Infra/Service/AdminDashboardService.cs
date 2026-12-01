using FundRise.Core.DTOs.Dashboard;
using FundRise.Core.Repository;
using FundRise.Core.Service;

namespace FundRise.Infra.Service;

public class AdminDashboardService(
    IAdminDashboardRepository repository)
    : IAdminDashboardService
{
    public async Task<AdminDashboardKpiResponse> GetKpisAsync(
        CancellationToken cancellationToken = default)
    {
        var data = await repository.GetKpisAsync(cancellationToken);

        var totalClosed =
            data.SuccessfulCampaigns + data.FailedCampaigns;

        var successRate = totalClosed == 0
            ? 0m
            : Math.Round(
                (decimal)data.SuccessfulCampaigns /
                totalClosed * 100m, 2);

        return new AdminDashboardKpiResponse(
            data.LiveCampaigns,
            data.RaisedThisMonth,
            successRate,
            data.BackersThisMonth);
    }
}