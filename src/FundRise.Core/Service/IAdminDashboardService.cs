using FundRise.Core.DTOs.Dashboard;

namespace FundRise.Core.Service;

public interface IAdminDashboardService
{
    Task<AdminDashboardKpiResponse> GetKpisAsync(
        CancellationToken cancellationToken = default);

    Task<List<MonthlyRaisedResponse>> GetMonthlyRaisedAsync(
        CancellationToken cancellationToken = default);

    Task<List<CampaignFundingResponse>> GetCampaignFundingAsync(
        CancellationToken cancellationToken = default);
}
