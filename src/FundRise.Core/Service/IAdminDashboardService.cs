using FundRise.Core.DTOs.Dashboard;

namespace FundRise.Core.Service;

public interface IAdminDashboardService
{
    Task<AdminDashboardKpiResponse> GetKpisAsync(
        CancellationToken cancellationToken = default);
}