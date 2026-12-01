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
    [EndpointDescription(
        "Returns four dashboard KPIs: " +
        "Live campaigns, total paid pledge amounts this month, " +
        "campaign success rate over the last 90 days, " +
        "and distinct backers with paid pledges this month. " +
        "SuccessRate is a percentage between 0 and 100, " +
        "calculated as Successful / (Successful + Failed) * 100. " +
        "Returns 0 when no successful or failed campaigns " +
        "were closed during the last 90 days. " +
        "Monthly and 90-day calculations use UTC.")]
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