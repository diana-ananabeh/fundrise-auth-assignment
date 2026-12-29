using FundRise.Core.DTOs.Stats;
using FundRise.Core.Repository;
using FundRise.Core.Service;

namespace FundRise.Infra.Service;

public class PublicStatsService(IPublicStatsRepository repository)
    : IPublicStatsService
{
    public async Task<PublicStatsResponse> GetPublicStatsAsync(
        CancellationToken cancellationToken = default)
    {
        var data = await repository.GetPublicStatsAsync(cancellationToken);

        return data with
        {
            AverageFundedPercent = Math.Round(data.AverageFundedPercent, 1)
        };
    }
}