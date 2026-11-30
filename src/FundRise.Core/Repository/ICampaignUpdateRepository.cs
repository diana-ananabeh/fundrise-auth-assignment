using FundRise.Core.DTOs;
using FundRise.Core.DTOs.CampaignUpdates;
using FundRise.Core.Entities;
using FundRise.Core.Enums;

namespace FundRise.Core.Repository;

public interface ICampaignUpdateRepository
{
    Task<(int OwnerId, CampaignStatus Status)?> GetCampaignSummaryAsync(
        int campaignId,
        CancellationToken ct = default);

    Task AddAsync(CampaignUpdate update, CancellationToken ct = default);

    Task<PagedResult<CampaignUpdateDto>> GetByCampaignIdAsync(
        int campaignId,
        int page,
        int pageSize,
        CancellationToken ct = default);
}
