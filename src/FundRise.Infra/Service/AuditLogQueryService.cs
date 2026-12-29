using FluentValidation;
using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Audit;
using FundRise.Core.Repository;
using FundRise.Core.Service;

namespace FundRise.Infra.Service;

public class AuditLogQueryService(
    IAuditLogQueryRepository repository,
    IValidator<AuditLogFilterDto> validator) : IAuditLogQueryService
{
    public async Task<PagedResult<AuditLogDto>> GetAuditLogsAsync(
        AuditLogFilterDto filter,
        CancellationToken ct = default)
    {
        await validator.ValidateAndThrowAsync(filter, ct);
        return await repository.GetPagedAsync(filter, ct);
    }
}
