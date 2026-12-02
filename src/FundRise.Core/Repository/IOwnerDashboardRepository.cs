using FundRise.Core.DTOs.OwnerDashboard;

namespace FundRise.Core.Repository;

public interface IOwnerDashboardRepository
{
    // Paid pledges of the owner's campaigns, grouped by campaign and UTC day.
    Task<List<OwnerDailyRaisedData>> GetRaisedPerDayAsync(
        int ownerId,
        CancellationToken cancellationToken = default);

    // Every reward tier of the owner's campaigns with its number of Paid pledges.
    Task<List<OwnerTierPledgesData>> GetPledgesPerTierAsync(
        int ownerId,
        CancellationToken cancellationToken = default);
}
