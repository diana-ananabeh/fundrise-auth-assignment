

using FundRise.Core.Entities;

namespace FundRise.Core.Repository;

public interface ICampaignRepository
{
    Task<Campaign?> GetByIdAsync(int id);

    Task<List<Campaign>> GetPendingReviewAsync();

    Task<List<Campaign>> GetAllByOwnerIdAsync(int ownerId);

    Task AddAsync(Campaign campaign);

    Task UpdateAsync(Campaign campaign);
}
