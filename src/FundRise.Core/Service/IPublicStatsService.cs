using FundRise.Core.DTOs.Stats;

namespace FundRise.Core.Service;

public interface IPublicStatsService
{
    Task<PublicStatsResponse> GetPublicStatsAsync(
        CancellationToken cancellationToken = default);
}