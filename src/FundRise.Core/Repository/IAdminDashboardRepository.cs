using FundRise.Core.DTOs.Dashboard;

namespace FundRise.Core.Repository;

public interface IAdminDashboardRepository
{
    Task<AdminDashboardKpiData> GetKpisAsync(
        CancellationToken cancellationToken = default);

    Task<List<MonthlyRaisedData>> GetMonthlyRaisedAsync(
        DateTime startDate,
        DateTime endDate,
        CancellationToken cancellationToken = default);

    Task<List<CampaignFundingData>> GetCampaignFundingAsync(
        CancellationToken cancellationToken = default);
}
