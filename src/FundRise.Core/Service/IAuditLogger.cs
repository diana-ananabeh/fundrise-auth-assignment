namespace FundRise.Core.Service;

public interface IAuditLogger
{
    Task LogAsync(
        int? userId,
        string action,
        string entityType,
        int? entityId = null,
        string? details = null,
        CancellationToken cancellationToken = default);
}
