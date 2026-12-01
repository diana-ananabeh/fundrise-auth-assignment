using FundRise.Core.DTOs.Dashboard;

namespace FundRise.Core.Repository;

public interface IAdminDashboardRepository
{
    Task<AdminDashboardKpiData> GetKpisAsync(
        CancellationToken cancellationToken = default);
}