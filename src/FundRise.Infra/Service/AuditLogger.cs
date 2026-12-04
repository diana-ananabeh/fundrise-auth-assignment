using FundRise.Core.Entities;
using FundRise.Core.Service;
using FundRise.Infra.Data;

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

        await dbContext.SaveChangesAsync(cancellationToken);
    }
}
