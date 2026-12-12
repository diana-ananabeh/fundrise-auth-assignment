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
        // Retrieve visible top-level comments only.
        var query = db.Comments
            .AsNoTracking()
            .Where(c =>
                c.CampaignId == campaignId &&
                !c.IsHidden &&
                c.ParentId == null);

        var totalCount = await query.CountAsync(ct);

        // Protect against pagination overflow.
        long offset = (long)(page - 1) * pageSize;

        if (offset >= totalCount)
        {
            return new PagedResult<CommentResponse>(
                Array.Empty<CommentResponse>(),
                totalCount,
                page,
                pageSize);
        }

        // Apply pagination to original comments only.
        var comments = await query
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

        var parentIds = comments
            .Select(c => c.Id)
            .ToArray();

        // Retrieve visible replies belonging to this page.
        var replies = await db.Comments
            .AsNoTracking()
            .Where(c =>
                c.CampaignId == campaignId &&
                !c.IsHidden &&
                c.ParentId.HasValue &&
                parentIds.Contains(c.ParentId.Value) &&
                c.Parent != null &&
                !c.Parent.IsHidden)
            .OrderBy(c => c.CreatedAt)
            .ThenBy(c => c.Id)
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

        // Group replies by their original comment ID.
        var repliesByParent = replies
            .ToLookup(r => r.ParentId!.Value);

        // Attach replies to their original comments.
        var items = comments
            .Select(comment => comment with
            {
                Replies = repliesByParent[comment.Id]
                    .ToArray()
            })
            .ToList();

        return new PagedResult<CommentResponse>(
            items,
            totalCount,
            page,
            pageSize);
    }
}
