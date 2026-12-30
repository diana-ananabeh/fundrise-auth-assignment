using FundRise.Core.DTOs.AI;

namespace FundRise.Core.Service;

public interface IAiCampaignAssistantService
{
    Task<GenerateCampaignDraftResponse> GenerateDraftAsync(
        GenerateCampaignDraftRequest request,
        CancellationToken cancellationToken = default);
}
