using System.Globalization;
using FundRise.Core.Constants;
using FundRise.Core.DTOs.OwnerDashboard;
using FundRise.Core.Exceptions;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Core.Service;

namespace FundRise.Infra.Service;

public class OwnerDashboardService(
    IOwnerDashboardRepository repository,
    ICurrentUser currentUser) : IOwnerDashboardService
{
    public async Task<List<OwnerDailyRaisedResponse>> GetRaisedPerDayAsync(
        CancellationToken cancellationToken = default)
    {
        var ownerId = GetCurrentOwnerId();

        var rows = await repository.GetRaisedPerDayAsync(
            ownerId, cancellationToken);

        return rows
            .GroupBy(r => new { r.CampaignId, r.CampaignTitle })
            .Select(g => new OwnerDailyRaisedResponse(
                g.Key.CampaignId,
                g.Key.CampaignTitle,
                g.OrderBy(r => r.Year)
                    .ThenBy(r => r.Month)
                    .ThenBy(r => r.Day)
                    .Select(r => new DailyRaisedPointResponse(
                        new DateTime(r.Year, r.Month, r.Day)
                            .ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                        r.AmountRaised))
                    .ToList()))
            .OrderBy(c => c.CampaignId)
            .ToList();
    }

    public async Task<List<OwnerTierPledgesResponse>> GetPledgesPerTierAsync(
        CancellationToken cancellationToken = default)
    {
        var ownerId = GetCurrentOwnerId();

        var rows = await repository.GetPledgesPerTierAsync(
            ownerId, cancellationToken);

        return rows
            .GroupBy(r => new { r.CampaignId, r.CampaignTitle })
            .Select(g => new OwnerTierPledgesResponse(
                g.Key.CampaignId,
                g.Key.CampaignTitle,
                g.Select(r => new TierPledgesCountResponse(
                        r.RewardTierId,
                        r.RewardTierTitle,
                        r.PledgesCount))
                    .ToList()))
            .OrderBy(c => c.CampaignId)
            .ToList();
    }

    // The owner id always comes from the token, never from the request.
    private int GetCurrentOwnerId()
    {
        // Throws UnauthorizedException (401) when nobody is logged in
        var ownerId = currentUser.Id;

        if (!currentUser.IsInRole(Roles.CampaignOwner))
        {
            throw new ForbiddenException(
                "Only campaign owners can view the owner dashboard.");
        }

        return ownerId;
    }
}
