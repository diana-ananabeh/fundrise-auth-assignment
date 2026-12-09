using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Comments;
using FundRise.Core.Entities;
using FundRise.Core.Repository;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Infra.Repository;

public class EfCommentRepository(AppDbContext db)
    : ICommentRepository
{
    public async Task AddAsync(
        Comment comment,
        CancellationToken ct = default)
    {
        await db.Comments.AddAsync(comment, ct);
        await db.SaveChangesAsync(ct);
    }

    public async Task<Comment?> GetByIdAsync(
        int id,
        CancellationToken ct = default)
    {
        return await db.Comments
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == id, ct);
    }

    public async Task<PagedResult<CommentResponse>>
        GetByCampaignIdAsync(
            int campaignId,
            int page,
            int pageSize,
            CancellationToken ct = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 50);

        // BONUS-08 compatibility:
        // Exclude hidden comments and replies whose
        // original parent comment is hidden.
        var query = db.Comments
            .AsNoTracking()
            .Where(c =>
                c.CampaignId == campaignId &&
                !c.IsHidden &&
                (c.ParentId == null ||
                    (c.Parent != null &&
                     !c.Parent.IsHidden)));

        var totalCount = await query.CountAsync(ct);

        long offset = (long)(page - 1) * pageSize;

        if (offset >= totalCount)
        {
            return new PagedResult<CommentResponse>(
                Array.Empty<CommentResponse>(),
                totalCount,
                page,
                pageSize);
        }

        var items = await query
            .OrderByDescending(c => c.CreatedAt)
            .ThenByDescending(c => c.Id)
            .Skip((int)offset)
            .Take(pageSize)
            .Select(c => new CommentResponse(
                c.Id,
                c.CampaignId,
                c.UserId,
                c.User!.FullName,
                c.User!.PhotoUrl,
                c.ParentId,
                c.Text,
                c.CreatedAt))
            .ToListAsync(ct);

        return new PagedResult<CommentResponse>(
            items,
            totalCount,
            page,
            pageSize);
    }
}