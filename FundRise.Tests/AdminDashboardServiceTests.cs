using FundRise.Core.DTOs.Dashboard;
using FundRise.Core.Repository;
using FundRise.Infra.Service;
using Xunit;

namespace FundRise.Tests;

public class AdminDashboardServiceTests
{
    private sealed class FakeRepository(
        AdminDashboardKpiData data)
        : IAdminDashboardRepository
    {
        public Task<AdminDashboardKpiData> GetKpisAsync(
            CancellationToken cancellationToken = default)
        {
            return Task.FromResult(data);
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
            new FakeRepository(data));

        var result = await service.GetKpisAsync();

        Assert.Equal((decimal)expected, result.SuccessRate);
    }

    [Fact]
    public async Task GetKpisAsync_ReturnsAllKpis()
    {
        var data = new AdminDashboardKpiData(
            4, 500m, 3, 1, 2);

        var service = new AdminDashboardService(
            new FakeRepository(data));

        var result = await service.GetKpisAsync();

        Assert.Equal(4, result.LiveCampaigns);
        Assert.Equal(500m, result.RaisedThisMonth);
        Assert.Equal(75m, result.SuccessRate);
        Assert.Equal(2, result.BackersThisMonth);
    }
}