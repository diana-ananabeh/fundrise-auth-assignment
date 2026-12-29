using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Campaigns;

namespace FundRise.Core.Service;

public interface ICampaignService
{
    Task<CampaignResponse> CreateAsync(CreateCampaignRequest request);

    Task<CampaignResponse> UpdateAsync(int id, UpdateCampaignRequest request);

    Task<CampaignResponse> GetByIdAsync(int id);

    // FR-12: the campaign page. Anyone can open a Live, Successful or Failed campaign;
    // any other campaign is visible only to its owner and to Admins.
    Task<CampaignDetailsResponse> GetDetailsAsync(int id);

    // FR-11: the public list. Anyone can call it, so no current user is needed.
    Task<PagedResult<CampaignListItemResponse>> GetPublicCampaignsAsync(
        int page, int pageSize, CampaignListRequest request);

    Task<PagedResult<CampaignResponse>> GetMyCampaignsAsync(int page, int pageSize);

    Task<PagedResult<CampaignResponse>> GetPendingReviewAsync(int page, int pageSize);

    Task<CampaignResponse> SubmitAsync(int id);

    Task<CampaignResponse> ApproveAsync(int id);

    Task<CampaignResponse> RejectAsync(int id, RejectCampaignRequest request);
    Task<CampaignResponse> CancelAsync(int id, CancelCampaignRequest request);

    Task<CampaignResponse> ResubmitAsync(int id);
}
