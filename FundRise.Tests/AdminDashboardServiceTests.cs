using FundRise.Core.DTOs.Dashboard;
using FundRise.Core.Repository;
using FundRise.Infra.Service;
using Xunit;

namespace FundRise.Tests;

public class AdminDashboardServiceTests
{
    private sealed class FixedTimeProvider : TimeProvider
    {
        public override DateTimeOffset GetUtcNow()
            => new DateTimeOffset(2026, 2, 15, 12, 0, 0, TimeSpan.Zero);
    }

    private static readonly TimeProvider Clock = new FixedTimeProvider();

    private sealed class FakeRepository(
        AdminDashboardKpiData data,
        List<MonthlyRaisedData>? monthlyData = null,
        List<CampaignFundingData>? campaignData = null)
        : IAdminDashboardRepository
    {
        public DateTime StartDate { get; private set; }
        public DateTime EndDate { get; private set; }

        public Task<AdminDashboardKpiData> GetKpisAsync(
            CancellationToken cancellationToken = default)
        {
            return Task.FromResult(data);
        }

        public Task<List<MonthlyRaisedData>> GetMonthlyRaisedAsync(
            DateTime startDate,
            DateTime endDate,
            CancellationToken cancellationToken = default)
        {
            StartDate = startDate;
            EndDate = endDate;

            return Task.FromResult(
                monthlyData ?? new List<MonthlyRaisedData>());
        }

        public Task<List<CampaignFundingData>> GetCampaignFundingAsync(
            CancellationToken cancellationToken = default)
        {
            return Task.FromResult(
                campaignData ?? new List<CampaignFundingData>());
        }
    }

    [Theory]
    [InlineData(0, 0, 0)]
    [InlineData(0, 5, 0)]
    [InlineData(5, 0, 100)]
    [InlineData(5, 5, 50)]
    [InlineData(3, 1, 75)]
    [InlineData(1, 2, 33.33)]
    [InlineData(2, 1, 66.67)]
    public async Task GetKpisAsync_CalculatesSuccessRate(
        int successful,
        int failed,
        double expected)
    {
        var data = new AdminDashboardKpiData(
            4, 500m, successful, failed, 3);

        var service = new AdminDashboardService(
            new FakeRepository(data), Clock);

        var result = await service.GetKpisAsync();

        Assert.Equal((decimal)expected, result.SuccessRate);
    }

    [Fact]
    public async Task GetKpisAsync_ReturnsAllKpis()
    {
        var data = new AdminDashboardKpiData(
            4, 500m, 3, 1, 2);

        var service = new AdminDashboardService(
            new FakeRepository(data), Clock);

        var result = await service.GetKpisAsync();

        Assert.Equal(4, result.LiveCampaigns);
        Assert.Equal(500m, result.RaisedThisMonth);
        Assert.Equal(75m, result.SuccessRate);
        Assert.Equal(2, result.BackersThisMonth);
    }

    [Fact]
    public async Task GetMonthlyRaisedAsync_ReturnsSixMonthsInOrder()
    {
        var now = Clock.GetUtcNow().UtcDateTime;
        var currentMonth = new DateTime(
            now.Year, now.Month, 1,
            0, 0, 0, DateTimeKind.Utc);

        var repository = new FakeRepository(
            new AdminDashboardKpiData(0, 0m, 0, 0, 0));

        var service = new AdminDashboardService(repository, Clock);

        var result = await service.GetMonthlyRaisedAsync();

        Assert.Equal(6, result.Count);
        Assert.Equal(currentMonth.AddMonths(-5), repository.StartDate);
        Assert.Equal(currentMonth.AddMonths(1), repository.EndDate);
        Assert.Equal(DateTimeKind.Utc, repository.StartDate.Kind);
        Assert.Equal(DateTimeKind.Utc, repository.EndDate.Kind);

        for (var i = 0; i < 6; i++)
        {
            var expected = currentMonth.AddMonths(i - 5)
                .ToString("yyyy-MM",
                    System.Globalization.CultureInfo.InvariantCulture);

            Assert.Equal(expected, result[i].Month);
            Assert.Equal(0m, result[i].AmountRaised);
        }
    }

    [Fact]
    public async Task GetMonthlyRaisedAsync_FillsMissingMonthsWithZero()
    {
        var now = Clock.GetUtcNow().UtcDateTime;
        var currentMonth = new DateTime(now.Year, now.Month, 1);
        var firstMonth = currentMonth.AddMonths(-5);

        var monthlyData = new List<MonthlyRaisedData>
        {
            new(currentMonth.Year, currentMonth.Month, 300m),
            new(firstMonth.Year, firstMonth.Month, 150m)
        };

        var service = new AdminDashboardService(
            new FakeRepository(
                new AdminDashboardKpiData(0, 0m, 0, 0, 0),
                monthlyData: monthlyData), Clock);

        var result = await service.GetMonthlyRaisedAsync();

        Assert.Equal(6, result.Count);
        Assert.Equal(150m, result[0].AmountRaised);
        Assert.Equal(300m, result[5].AmountRaised);

        Assert.All(result.Skip(1).Take(4),
            month => Assert.Equal(0m, month.AmountRaised));
    }

    [Theory]
    [InlineData(1000, 500, 50)]
    [InlineData(1000, 0, 0)]
    [InlineData(1000, 1000, 100)]
    [InlineData(1000, 1500, 150)]
    [InlineData(3, 1, 33.3)]
    [InlineData(3, 2, 66.7)]
    [InlineData(0, 500, 0)]
    [InlineData(-100, 500, 0)]
    public async Task GetCampaignFundingAsync_CalculatesPercentFunded(
        double goal,
        double raisedAmount,
        double expected)
    {
        var endDate = Clock.GetUtcNow().UtcDateTime.AddDays(10);

        var campaigns = new List<CampaignFundingData>
        {
            new(1, "Test Campaign",
                (decimal)goal,
                (decimal)raisedAmount,
                endDate)
        };

        var service = new AdminDashboardService(
            new FakeRepository(
                new AdminDashboardKpiData(0, 0m, 0, 0, 0),
                campaignData: campaigns), Clock);

        var result = await service.GetCampaignFundingAsync();

        var campaign = Assert.Single(result);

        Assert.Equal(1, campaign.CampaignId);
        Assert.Equal("Test Campaign", campaign.Title);
        Assert.Equal((decimal)goal, campaign.Goal);
        Assert.Equal((decimal)raisedAmount, campaign.RaisedAmount);
        Assert.Equal((decimal)expected, campaign.PercentFunded);
        Assert.Equal(endDate, campaign.EndDate);
    }

    [Fact]
    public async Task GetCampaignFundingAsync_ReturnsEmptyWhenNoCampaigns()
    {
        var service = new AdminDashboardService(
            new FakeRepository(
                new AdminDashboardKpiData(0, 0m, 0, 0, 0)), Clock);

        var result = await service.GetCampaignFundingAsync();

        Assert.Empty(result);
    }
}
