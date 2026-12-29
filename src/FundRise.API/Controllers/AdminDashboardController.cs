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

    [HttpGet("raised-per-month")]
    [EndpointSummary("Get monthly raised amounts (Admin)")]
    [EndpointDescription(
        "Returns total paid pledge amounts for the last six calendar months, " +
        "including the current month. Months are ordered chronologically " +
        "and months without paid pledges return zero. " +
        "Month format is yyyy-MM. All calculations use UTC.")]
    [ProducesResponseType(typeof(List<MonthlyRaisedResponse>), 200)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    public async Task<ActionResult<List<MonthlyRaisedResponse>>> GetMonthlyRaised(
        CancellationToken cancellationToken)
    {
        var response = await adminDashboardService
            .GetMonthlyRaisedAsync(cancellationToken);

        return Ok(response);
    }

    [HttpGet("campaigns-funding")]
    [EndpointSummary("Get live campaigns funding percentages (Admin)")]
    [EndpointDescription(
        "Returns up to 10 Live campaigns with the earliest end dates. " +
        "Expired campaigns and campaigns without an end date are excluded. End dates are compared using UTC. " +
        "PercentFunded is calculated as RaisedAmount / Goal * 100, " +
        "rounded to one decimal place. " +
        "Returns zero when Goal is zero or negative. " +
        "PercentFunded may exceed 100.")]
    [ProducesResponseType(typeof(List<CampaignFundingResponse>), 200)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    public async Task<ActionResult<List<CampaignFundingResponse>>> GetCampaignFunding(
        CancellationToken cancellationToken)
    {
        var response = await adminDashboardService
            .GetCampaignFundingAsync(cancellationToken);

        return Ok(response);
    }
}
