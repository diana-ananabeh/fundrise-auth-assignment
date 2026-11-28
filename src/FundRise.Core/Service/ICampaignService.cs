using FundRise.Core.DTOs.Campaigns;

namespace FundRise.Core.Service;

public interface ICampaignService
{
    Task<CampaignResponse> CreateAsync(CreateCampaignRequest request);

    Task<CampaignResponse> UpdateAsync(int id, UpdateCampaignRequest request);

    Task<CampaignResponse> GetByIdAsync(int id);

    Task<List<CampaignResponse>> GetAllAsync();
}