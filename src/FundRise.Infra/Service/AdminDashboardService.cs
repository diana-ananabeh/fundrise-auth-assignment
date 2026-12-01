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
        return await repository.GetKpisAsync(cancellationToken);
    }
}