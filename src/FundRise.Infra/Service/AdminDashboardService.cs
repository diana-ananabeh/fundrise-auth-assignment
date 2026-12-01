using FundRise.Core.DTOs.Dashboard;
using FundRise.Core.Repository;
using FundRise.Core.Service;

namespace FundRise.Infra.Service;

public class AdminDashboardService(
    IAdminDashboardRepository repository,
    TimeProvider timeProvider)
    : IAdminDashboardService
{
    public async Task<AdminDashboardKpiResponse> GetKpisAsync(
        CancellationToken cancellationToken = default)
    {
        var data = await repository.GetKpisAsync(cancellationToken);

        var totalClosed =
            data.SuccessfulCampaigns + data.FailedCampaigns;

        var successRate = totalClosed == 0
            ? 0m
            : Math.Round(
                (decimal)data.SuccessfulCampaigns /
                totalClosed * 100m, 2);

        return new AdminDashboardKpiResponse(
            data.LiveCampaigns,
            data.RaisedThisMonth,
            successRate,
            data.BackersThisMonth);
    }

    public async Task<List<MonthlyRaisedResponse>> GetMonthlyRaisedAsync(
        CancellationToken cancellationToken = default)
    {
        var now = timeProvider.GetUtcNow().UtcDateTime;

        var currentMonth = new DateTime(
            now.Year, now.Month, 1,
            0, 0, 0, DateTimeKind.Utc);

        var startDate = currentMonth.AddMonths(-5);
        var endDate = currentMonth.AddMonths(1);

        var data = await repository.GetMonthlyRaisedAsync(
            startDate, endDate, cancellationToken);

        var amounts = data.ToDictionary(
            x => (x.Year, x.Month),
            x => x.AmountRaised);

        var response = new List<MonthlyRaisedResponse>();

        for (var i = 0; i < 6; i++)
        {
            var month = startDate.AddMonths(i);

            var amount = amounts.GetValueOrDefault(
                (month.Year, month.Month), 0m);

            response.Add(new MonthlyRaisedResponse(
                month.ToString(
                    "yyyy-MM",
                    System.Globalization.CultureInfo.InvariantCulture),
                amount));
        }

        return response;
    }

    public async Task<List<CampaignFundingResponse>> GetCampaignFundingAsync(
        CancellationToken cancellationToken = default)
    {
        var data = await repository.GetCampaignFundingAsync(
            cancellationToken);

        return data.Select(c => new CampaignFundingResponse(
            c.CampaignId,
            c.Title,
            c.Goal,
            c.RaisedAmount,
            c.Goal <= 0
                ? 0m
                : Math.Round(c.RaisedAmount / c.Goal * 100m, 1),
            c.EndDate))
            .ToList();
    }
}
