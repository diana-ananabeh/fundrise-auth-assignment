using FundRise.Core.DTOs.Stats;
using FundRise.Core.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Controllers;

[ApiController]
[Route("api/stats")]
public class PublicStatsController(IPublicStatsService publicStatsService) : ControllerBase
{
    /// <summary>
    /// Public platform statistics for the home page.
    /// </summary>
    [AllowAnonymous]
    [HttpGet("public")]
    [ResponseCache(Duration = 30)]
    [EndpointSummary("Get public platform statistics")]
    [EndpointDescription(
        "Returns platform-wide totals for the public home page: " +
        "count of public campaigns (Live, Successful, Failed), " +
        "live and successful campaign counts, " +
        "total amount raised from Paid pledges, " +
        "distinct backers with at least one Paid pledge, " +
        "and the average funded percentage across public campaigns with Goal > 0 " +
        "(RaisedAmount / Goal * 100, rounded to one decimal place). " +
        "Draft and other non-public statuses are excluded. " +
        "Only Paid pledges count toward raised amount and backers " +
        "(Pending, Failed, and Refunded are ignored). " +
        "Response is cached for 30 seconds.")]
    [ProducesResponseType(typeof(PublicStatsResponse), 200)]
    public async Task<ActionResult<PublicStatsResponse>> GetPublic(
        CancellationToken cancellationToken)
    {
        var response = await publicStatsService
            .GetPublicStatsAsync(cancellationToken);

        return Ok(response);
    }
}