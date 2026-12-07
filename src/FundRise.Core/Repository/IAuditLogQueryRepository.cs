using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Audit;

namespace FundRise.Core.Repository;

public interface IAuditLogQueryRepository
{
    Task<PagedResult<AuditLogDto>> GetPagedAsync(
        AuditLogFilterDto filter,
        CancellationToken ct = default);
}
