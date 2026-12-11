using FundRise.Core.Entities;
using FundRise.Core.Service;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Infra.Service;

public class AuditLogger(AppDbContext dbContext) : IAuditLogger
{
    public async Task LogAsync(
        int? userId,
        string action,
        string entityType,
        int? entityId = null,
        string? details = null,
        CancellationToken cancellationToken = default)
    {
        var auditLog = new AuditLog
        {
            UserId = userId,
            Action = action,
            EntityType = entityType,
            EntityId = entityId,
            Details = details,
            CreatedAt = DateTime.UtcNow
        };

        dbContext.AuditLogs.Add(auditLog);

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch
        {
            // Otherwise a later save on this DbContext (for example the next pledge
            // in the refund job) would write this failed record too.
            dbContext.Entry(auditLog).State = EntityState.Detached;
            throw;
        }
    }
}
