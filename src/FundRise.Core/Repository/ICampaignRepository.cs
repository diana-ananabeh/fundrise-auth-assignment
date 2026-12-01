using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Campaigns;
using FundRise.Core.Entities;
using FundRise.Core.Enums;

namespace FundRise.Core.Repository;

public interface ICampaignRepository
{
    Task<Campaign?> GetByIdAsync(int id);

    // FR-12: only the owner and the status, so the service can decide who may see the page
    // without loading the whole campaign
    Task<(int OwnerId, CampaignStatus Status)?> GetOwnerAndStatusAsync(int id);

    // FR-12: the campaign page (campaign, reward tiers and the latest updates),
    // projected straight into the response DTO. Returns null if the campaign does not exist.
    Task<CampaignDetailsResponse?> GetDetailsAsync(int id, int maxUpdates);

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
