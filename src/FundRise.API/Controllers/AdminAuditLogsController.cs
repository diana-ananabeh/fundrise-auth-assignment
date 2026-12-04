using FundRise.Core.Constants;
using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Audit;
using FundRise.Core.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Controllers;

[ApiController]
[Route("api/admin/audit-logs")]
[Authorize(Policy = Policies.AdminOnly)]
public class AdminAuditLogsController(IAuditLogQueryService auditLogQueryService) : ControllerBase
{
    [HttpGet]
    [EndpointSummary("List filtered and paginated audit logs (Admin only)")]
    [ProducesResponseType(typeof(PagedResult<AuditLogDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<PagedResult<AuditLogDto>>> GetAll(
        [FromQuery] int? userId,
        [FromQuery] string? action,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken ct = default)
    {
        var filter = new AuditLogFilterDto(
            userId,
            action,
            from,
            to,
            Math.Max(1, page),
            Math.Clamp(pageSize, 1, 50));

        var result = await auditLogQueryService.GetAuditLogsAsync(filter, ct);
        return Ok(result);
    }
}
