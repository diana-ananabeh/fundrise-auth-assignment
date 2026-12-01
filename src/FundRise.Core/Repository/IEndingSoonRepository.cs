namespace FundRise.Core.Repository;

public interface IEndingSoonRepository
{
    Task<List<(int Id, string Title, DateTime EndDate)>> GetLiveCampaignsEndingWithinAsync(
        DateTime fromUtc,
        DateTime toUtc,
        CancellationToken ct = default);

    Task<Dictionary<int, List<int>>> GetFollowerIdsByCampaignAsync(
        IEnumerable<int> campaignIds,
        CancellationToken ct = default);
}
