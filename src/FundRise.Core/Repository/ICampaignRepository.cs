using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Campaigns;
using FundRise.Core.Entities;

namespace FundRise.Core.Repository;

public interface ICampaignRepository
{
    Task<Campaign?> GetByIdAsync(int id);

    // Admin review queue: paged, projected straight into the response DTO
    Task<PagedResult<CampaignResponse>> GetPendingReviewAsync(int page, int pageSize);

    // FR-11 public list: only Live, Successful and Failed campaigns, filtered, sorted and paged,
    // projected straight into the card DTO
    Task<PagedResult<CampaignListItemResponse>> GetPublicPagedAsync(
        int page, int pageSize, CampaignListRequest request);

    // The owner's own campaigns: paged, projected straight into the response DTO
    Task<PagedResult<CampaignResponse>> GetPagedByOwnerIdAsync(int ownerId, int page, int pageSize);

    Task AddAsync(Campaign campaign);

    Task UpdateAsync(Campaign campaign);
}
