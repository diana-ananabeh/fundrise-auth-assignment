using FundRise.Core.DTOs.OwnerDashboard;

namespace FundRise.Core.Service;

public interface IOwnerDashboardService
{
    Task<List<OwnerDailyRaisedResponse>> GetRaisedPerDayAsync(
        CancellationToken cancellationToken = default);

    Task<List<OwnerTierPledgesResponse>> GetPledgesPerTierAsync(
        CancellationToken cancellationToken = default);
}
