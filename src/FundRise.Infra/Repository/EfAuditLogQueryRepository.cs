using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Audit;
using FundRise.Core.Repository;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Infra.Repository;

public class EfAuditLogQueryRepository(AppDbContext db) : IAuditLogQueryRepository
{
    public async Task<PagedResult<AuditLogDto>> GetPagedAsync(
        AuditLogFilterDto filter,
        CancellationToken ct = default)
    {
        var query = db.AuditLogs.AsNoTracking();

        if (filter.UserId.HasValue)
            query = query.Where(a => a.UserId == filter.UserId.Value);

        if (!string.IsNullOrWhiteSpace(filter.Action))
        {
            var action = filter.Action.Trim();
            query = query.Where(a => a.Action == action);
        }

        if (filter.From.HasValue)
            query = query.Where(a => a.CreatedAt >= filter.From.Value);

        if (filter.To.HasValue)
            query = query.Where(a => a.CreatedAt <= filter.To.Value);

        var totalCount = await query.CountAsync(ct);

        var items = await query
            .OrderByDescending(a => a.CreatedAt)
            .ThenByDescending(a => a.Id)
            .Skip((filter.Page - 1) * filter.PageSize)
            .Take(filter.PageSize)
            .Select(a => new AuditLogDto(
                a.Id,
                a.UserId,
                a.User != null ? a.User.Email : null,
                a.Action,
                a.EntityType,
                a.EntityId,
                a.Details,
                a.CreatedAt))
            .ToListAsync(ct);

        return new PagedResult<AuditLogDto>(items, totalCount, filter.Page, filter.PageSize);
    }
}
