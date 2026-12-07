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
        {
            var fromUtc = ToUtc(filter.From.Value);
            query = query.Where(a => a.CreatedAt >= fromUtc);
        }

        if (filter.To.HasValue)
        {
            var toUtc = ToUtc(filter.To.Value);
            query = query.Where(a => a.CreatedAt <= toUtc);
        }

        var totalCount = await query.CountAsync(ct);

        var skipLong = (long)(filter.Page - 1) * filter.PageSize;
        if (skipLong > int.MaxValue)
            return new PagedResult<AuditLogDto>([], totalCount, filter.Page, filter.PageSize);

        var items = await query
            .OrderByDescending(a => a.CreatedAt)
            .ThenByDescending(a => a.Id)
            .Skip((int)skipLong)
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

    private static DateTime ToUtc(DateTime value) => value.Kind switch
    {
        DateTimeKind.Utc => value,
        DateTimeKind.Local => value.ToUniversalTime(),
        _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
    };
}
