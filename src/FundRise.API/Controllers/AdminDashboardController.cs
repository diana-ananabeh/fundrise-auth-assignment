using FundRise.Core.Constants;
using FundRise.Core.DTOs.Dashboard;
using FundRise.Core.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Controllers;

[ApiController]
[Route("api/admin/dashboard")]
[Authorize(Policy = Policies.AdminOnly)]
public class AdminDashboardController(
    IAdminDashboardService adminDashboardService) : ControllerBase
{
    [HttpGet("kpis")]
    [EndpointSummary("Get dashboard KPIs (Admin)")]
    [ProducesResponseType(typeof(AdminDashboardKpiResponse), 200)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    public async Task<ActionResult<AdminDashboardKpiResponse>> GetKpis(
        CancellationToken cancellationToken)
    {
        var response = await adminDashboardService
            .GetKpisAsync(cancellationToken);

        return Ok(response);
    }
}