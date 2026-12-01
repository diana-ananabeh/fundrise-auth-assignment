using FundRise.Core.DTOs.Social;

namespace FundRise.Core.Repository;

public interface IEndingSoonRepository
{
    /// <summary>Live campaigns whose EndDate is after fromUtc and up to (and including) toUtc.</summary>
    Task<List<EndingSoonCampaignDto>> GetLiveCampaignsEndingWithinAsync(
        DateTime fromUtc,
        DateTime toUtc,
        CancellationToken ct = default);

    Task<Dictionary<int, List<int>>> GetFollowerIdsByCampaignAsync(
        IEnumerable<int> campaignIds,
        CancellationToken ct = default);
}