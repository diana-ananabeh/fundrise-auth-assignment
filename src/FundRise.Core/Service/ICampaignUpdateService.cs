using FundRise.Core.DTOs;
using FundRise.Core.DTOs.CampaignUpdates;

namespace FundRise.Core.Service;

public interface ICampaignUpdateService
{
    Task<CampaignUpdateDto> CreateAsync(
        int campaignId,
        CreateCampaignUpdateRequest request,
        CancellationToken ct = default);

    Task<PagedResult<CampaignUpdateDto>> GetByCampaignIdAsync(
        int campaignId,
        int page,
        int pageSize,
        CancellationToken ct = default);
}
