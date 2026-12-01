using FundRise.Core.DTOs.Dashboard;

namespace FundRise.Core.Repository;

public interface IAdminDashboardRepository
{
    Task<AdminDashboardKpiResponse> GetKpisAsync(
        CancellationToken cancellationToken = default);
}