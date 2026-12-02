using FundRise.Core.Constants;
using FundRise.Core.DTOs.OwnerDashboard;
using FundRise.Core.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Controllers;

[ApiController]
[Route("api/owner/dashboard")]
[Authorize(Policy = Policies.OwnerOnly)]
public class OwnerDashboardController(
    IOwnerDashboardService ownerDashboardService) : ControllerBase
{
    [HttpGet("raised-per-day")]
    [EndpointSummary("Get amount raised per day (Campaign Owner)")]
    [EndpointDescription(
        "Returns the amount raised per day for the authenticated " +
        "campaign owner's own campaigns only. Only Paid pledges are " +
        "counted, grouped by the UTC day of PaidAt. Only days with at " +
        "least one Paid pledge are returned. Campaigns without Paid " +
        "pledges are not returned. The owner is taken from the JWT; " +
        "no id is accepted. Date format is yyyy-MM-dd.")]
    [ProducesResponseType(typeof(List<OwnerDailyRaisedResponse>), 200)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    public async Task<ActionResult<List<OwnerDailyRaisedResponse>>> GetRaisedPerDay(
        CancellationToken cancellationToken)
    {
        var response = await ownerDashboardService
            .GetRaisedPerDayAsync(cancellationToken);

        return Ok(response);
    }

    [HttpGet("pledges-per-tier")]
    [EndpointSummary("Get number of pledges per reward tier (Campaign Owner)")]
    [EndpointDescription(
        "Returns, for the authenticated campaign owner's own campaigns " +
        "only, every reward tier with its number of Paid pledges. " +
        "Tiers without pledges are returned with a count of 0. " +
        "Pledges that did not choose a reward tier are not counted. " +
        "The owner is taken from the JWT; no id is accepted.")]
    [ProducesResponseType(typeof(List<OwnerTierPledgesResponse>), 200)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    public async Task<ActionResult<List<OwnerTierPledgesResponse>>> GetPledgesPerTier(
        CancellationToken cancellationToken)
    {
        var response = await ownerDashboardService
            .GetPledgesPerTierAsync(cancellationToken);

        return Ok(response);
    }
}
