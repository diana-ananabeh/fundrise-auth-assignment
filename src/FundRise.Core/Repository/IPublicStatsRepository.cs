using FundRise.Core.DTOs.Stats;

namespace FundRise.Core.Repository;

public interface IPublicStatsRepository
{
    Task<PublicStatsResponse> GetPublicStatsAsync(
        CancellationToken cancellationToken = default);
}