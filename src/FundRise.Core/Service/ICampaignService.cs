using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Campaigns;

namespace FundRise.Core.Service;

public interface ICampaignService
{
    Task<CampaignResponse> CreateAsync(CreateCampaignRequest request);

    Task<CampaignResponse> UpdateAsync(int id, UpdateCampaignRequest request);

    Task<CampaignResponse> GetByIdAsync(int id);

    Task<PagedResult<CampaignResponse>> GetMyCampaignsAsync(int page, int pageSize);

    Task<PagedResult<CampaignResponse>> GetPendingReviewAsync(int page, int pageSize);

    Task<CampaignResponse> SubmitAsync(int id);

    Task<CampaignResponse> ApproveAsync(int id);

    Task<CampaignResponse> RejectAsync(int id, RejectCampaignRequest request);
    Task<CampaignResponse> CancelAsync(int id, CancelCampaignRequest request);

    Task<CampaignResponse> ResubmitAsync(int id);
}
