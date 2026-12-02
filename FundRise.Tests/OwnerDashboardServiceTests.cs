using FundRise.Core.Constants;
using FundRise.Core.DTOs.OwnerDashboard;
using FundRise.Core.Exceptions;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Infra.Service;
using Xunit;

namespace FundRise.Tests;

public class OwnerDashboardServiceTests
{
    private const int OwnerA = 1;
    private const int OwnerB = 2;

    private static FakeOwnerDashboardRepository CreateRepository()
    {
        var repository = new FakeOwnerDashboardRepository();

        // Owner A: campaign 10 (two days) and campaign 11 (one day)
        repository.DailyByOwner[OwnerA] =
        [
            new OwnerDailyRaisedData(10, "Campaign 10", 2026, 3, 5, 50m),
            new OwnerDailyRaisedData(10, "Campaign 10", 2026, 3, 2, 25m),
            new OwnerDailyRaisedData(11, "Campaign 11", 2026, 3, 1, 100m)
        ];

        // Owner B: campaign 20 (must never be visible to owner A)
        repository.DailyByOwner[OwnerB] =
        [
            new OwnerDailyRaisedData(20, "Campaign 20", 2026, 3, 3, 999m)
        ];

        repository.TiersByOwner[OwnerA] =
        [
            new OwnerTierPledgesData(10, "Campaign 10", 100, "Bronze", 3),
            new OwnerTierPledgesData(10, "Campaign 10", 101, "Gold", 0)
        ];

        repository.TiersByOwner[OwnerB] =
        [
            new OwnerTierPledgesData(20, "Campaign 20", 200, "Other", 9)
        ];

        return repository;
    }

    // ---------- Amount raised per day ----------

    [Fact]
    public async Task GetRaisedPerDay_ReturnsOnlyCurrentOwnersCampaigns()
    {
        var repository = CreateRepository();
        var service = new OwnerDashboardService(
            repository, new FakeCurrentUser { OwnerId = OwnerA });

        var result = await service.GetRaisedPerDayAsync();

        Assert.Equal(2, result.Count);
        Assert.Contains(result, c => c.CampaignId == 10);
        Assert.Contains(result, c => c.CampaignId == 11);
        Assert.DoesNotContain(result, c => c.CampaignId == 20);
    }

    [Fact]
    public async Task GetRaisedPerDay_OtherOwnerCannotSeeFirstOwnersData()
    {
        var repository = CreateRepository();
        var service = new OwnerDashboardService(
            repository, new FakeCurrentUser { OwnerId = OwnerB });

        var result = await service.GetRaisedPerDayAsync();

        var campaign = Assert.Single(result);
        Assert.Equal(20, campaign.CampaignId);
        Assert.Equal(999m, Assert.Single(campaign.Days).AmountRaised);
    }

    [Fact]
    public async Task GetRaisedPerDay_UsesOwnerIdFromCurrentUser()
    {
        var repository = CreateRepository();
        var service = new OwnerDashboardService(
            repository, new FakeCurrentUser { OwnerId = OwnerB });

        await service.GetRaisedPerDayAsync();

        Assert.Equal([OwnerB], repository.RequestedOwnerIds);
    }

    [Fact]
    public async Task GetRaisedPerDay_OrdersDaysAndFormatsDates()
    {
        var repository = CreateRepository();
        var service = new OwnerDashboardService(
            repository, new FakeCurrentUser { OwnerId = OwnerA });

        var result = await service.GetRaisedPerDayAsync();

        var campaign10 = result.Single(c => c.CampaignId == 10);

        Assert.Equal(2, campaign10.Days.Count);
        Assert.Equal("2026-03-02", campaign10.Days[0].Date);
        Assert.Equal(25m, campaign10.Days[0].AmountRaised);
        Assert.Equal("2026-03-05", campaign10.Days[1].Date);
        Assert.Equal(50m, campaign10.Days[1].AmountRaised);
    }

    [Fact]
    public async Task GetRaisedPerDay_OwnerWithoutPaidPledges_ReturnsEmptyList()
    {
        var repository = CreateRepository();
        var service = new OwnerDashboardService(
            repository, new FakeCurrentUser { OwnerId = 99 });

        var result = await service.GetRaisedPerDayAsync();

        Assert.Empty(result);
    }

    // ---------- Pledges per reward tier ----------

    [Fact]
    public async Task GetPledgesPerTier_ReturnsOnlyCurrentOwnersTiers()
    {
        var repository = CreateRepository();
        var service = new OwnerDashboardService(
            repository, new FakeCurrentUser { OwnerId = OwnerA });

        var result = await service.GetPledgesPerTierAsync();

        var campaign = Assert.Single(result);
        Assert.Equal(10, campaign.CampaignId);
        Assert.DoesNotContain(
            result, c => c.Tiers.Any(t => t.RewardTierId == 200));
    }

    [Fact]
    public async Task GetPledgesPerTier_OtherOwnerCannotSeeFirstOwnersData()
    {
        var repository = CreateRepository();
        var service = new OwnerDashboardService(
            repository, new FakeCurrentUser { OwnerId = OwnerB });

        var result = await service.GetPledgesPerTierAsync();

        var campaign = Assert.Single(result);
        Assert.Equal(20, campaign.CampaignId);
        Assert.Equal(9, Assert.Single(campaign.Tiers).PledgesCount);
    }

    [Fact]
    public async Task GetPledgesPerTier_KeepsTiersWithZeroPledges()
    {
        var repository = CreateRepository();
        var service = new OwnerDashboardService(
            repository, new FakeCurrentUser { OwnerId = OwnerA });

        var result = await service.GetPledgesPerTierAsync();

        var tiers = Assert.Single(result).Tiers;

        Assert.Equal(2, tiers.Count);
        Assert.Equal(3, tiers.Single(t => t.RewardTierId == 100).PledgesCount);
        Assert.Equal(0, tiers.Single(t => t.RewardTierId == 101).PledgesCount);
    }

    [Fact]
    public async Task GetPledgesPerTier_UsesOwnerIdFromCurrentUser()
    {
        var repository = CreateRepository();
        var service = new OwnerDashboardService(
            repository, new FakeCurrentUser { OwnerId = OwnerA });

        await service.GetPledgesPerTierAsync();

        Assert.Equal([OwnerA], repository.RequestedOwnerIds);
    }

    // ---------- Roles ----------

    [Theory]
    [InlineData(Roles.Admin)]
    [InlineData(Roles.Backer)]
    public async Task GetRaisedPerDay_NonOwnerRole_ThrowsForbidden(string role)
    {
        var repository = CreateRepository();
        var service = new OwnerDashboardService(
            repository, new FakeCurrentUser { OwnerId = OwnerA, Role = role });

        await Assert.ThrowsAsync<ForbiddenException>(
            () => service.GetRaisedPerDayAsync());

        Assert.Empty(repository.RequestedOwnerIds);
    }

    [Theory]
    [InlineData(Roles.Admin)]
    [InlineData(Roles.Backer)]
    public async Task GetPledgesPerTier_NonOwnerRole_ThrowsForbidden(string role)
    {
        var repository = CreateRepository();
        var service = new OwnerDashboardService(
            repository, new FakeCurrentUser { OwnerId = OwnerA, Role = role });

        await Assert.ThrowsAsync<ForbiddenException>(
            () => service.GetPledgesPerTierAsync());

        Assert.Empty(repository.RequestedOwnerIds);
    }

    [Fact]
    public async Task NotLoggedIn_ThrowsUnauthorized()
    {
        var repository = CreateRepository();
        var service = new OwnerDashboardService(
            repository, new FakeCurrentUser { IsAuthenticated = false });

        await Assert.ThrowsAsync<UnauthorizedException>(
            () => service.GetRaisedPerDayAsync());

        await Assert.ThrowsAsync<UnauthorizedException>(
            () => service.GetPledgesPerTierAsync());

        Assert.Empty(repository.RequestedOwnerIds);
    }

    // ---------- Fakes ----------

    // Holds data for several owners and returns only the rows of the
    // requested owner, like the real database query does.
    private class FakeOwnerDashboardRepository : IOwnerDashboardRepository
    {
        public Dictionary<int, List<OwnerDailyRaisedData>> DailyByOwner { get; } = new();

        public Dictionary<int, List<OwnerTierPledgesData>> TiersByOwner { get; } = new();

        public List<int> RequestedOwnerIds { get; } = new();

        public Task<List<OwnerDailyRaisedData>> GetRaisedPerDayAsync(
            int ownerId,
            CancellationToken cancellationToken = default)
        {
            RequestedOwnerIds.Add(ownerId);

            var rows = DailyByOwner.TryGetValue(ownerId, out var list)
                ? list.ToList()
                : new List<OwnerDailyRaisedData>();

            return Task.FromResult(rows);
        }

        public Task<List<OwnerTierPledgesData>> GetPledgesPerTierAsync(
            int ownerId,
            CancellationToken cancellationToken = default)
        {
            RequestedOwnerIds.Add(ownerId);

            var rows = TiersByOwner.TryGetValue(ownerId, out var list)
                ? list.ToList()
                : new List<OwnerTierPledgesData>();

            return Task.FromResult(rows);
        }
    }

    private class FakeCurrentUser : ICurrentUser
    {
        public int OwnerId { get; set; } = OwnerA;

        public bool IsAuthenticated { get; set; } = true;

        public string Role { get; set; } = Roles.CampaignOwner;

        public int Id => IsAuthenticated
            ? OwnerId
            : throw new UnauthorizedException("Not logged in.");

        public string Email => "owner@example.com";

        public bool IsInRole(string role)
        {
            return IsAuthenticated && Role == role;
        }
    }
}
