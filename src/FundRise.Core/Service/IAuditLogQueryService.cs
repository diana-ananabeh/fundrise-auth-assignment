using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Audit;

namespace FundRise.Core.Service;

public interface IAuditLogQueryService
{
    Task<PagedResult<AuditLogDto>> GetAuditLogsAsync(
        AuditLogFilterDto filter,
        CancellationToken ct = default);
}
