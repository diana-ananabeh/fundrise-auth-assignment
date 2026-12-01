using FundRise.Core.Entities;

namespace FundRise.Core.Repository;

public interface ICampaignClosingRepository
{
    Task<List<Campaign>> GetEndedLiveCampaignsAsync(DateTime now, CancellationToken ct = default);

    Task SaveChangesAsync(CancellationToken ct = default);

    Task<Dictionary<int, List<int>>> GetRecipientIdsByCampaignAsync(
        IEnumerable<int> campaignIds,
        CancellationToken ct = default);
}
