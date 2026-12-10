using FundRise.Core.Entities;
using FundRise.Core.Repository;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Infra.Repository;

public class EfCommentModerationRepository(AppDbContext db) : ICommentModerationRepository
{
    public Task<Comment?> GetByIdWithCampaignAsync(int commentId, CancellationToken ct = default)
    {
        return db.Comments
            .Include(c => c.Campaign)
            .FirstOrDefaultAsync(c => c.Id == commentId, ct);
    }

    public Task SaveChangesAsync(CancellationToken ct = default)
    {
        return db.SaveChangesAsync(ct);
    }
}
