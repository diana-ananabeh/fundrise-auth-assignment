using FundRise.Core.Entities;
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
