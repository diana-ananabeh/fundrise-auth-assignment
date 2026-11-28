
using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Core.Repository;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Infra.Repository;

public class CampaignRepository(AppDbContext db) : ICampaignRepository
{
    public async Task<Campaign?> GetByIdAsync(int id)
    {
        return await db.Campaigns
            .FirstOrDefaultAsync(c => c.Id == id);
    }

    public async Task<List<Campaign>> GetPendingReviewAsync()
    {
        return await db.Campaigns
            .Where(c => c.Status == CampaignStatus.PendingReview)
            .ToListAsync();
    }

    public async Task<List<Campaign>> GetAllByOwnerIdAsync(int ownerId)
    {
        return await db.Campaigns
            .Where(c => c.OwnerId == ownerId)
            .ToListAsync();
    }

    public async Task AddAsync(Campaign campaign)
    {
        await db.Campaigns.AddAsync(campaign);
        await db.SaveChangesAsync();
    }

    public async Task UpdateAsync(Campaign campaign)
    {
        db.Campaigns.Update(campaign);
        await db.SaveChangesAsync();
    }
}
