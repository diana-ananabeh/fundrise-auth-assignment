using FundRise.Core.Constants;
using FundRise.Core.DTOs.Payments;
using FundRise.Core.Security;
using FundRise.Core.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Controllers;

[ApiController]
[Route("api/payments")]
[Authorize(Policy = Policies.CanBack)]
public class PaymentsController(
    IPledgeService pledgeService,
    ICurrentUser currentUser) : ControllerBase
{
    [HttpPost("{orderId}/capture")]
    [ProducesResponseType(typeof(CapturePledgeResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status502BadGateway)]
    public async Task<ActionResult<CapturePledgeResponse>> Capture(
        string orderId)
    {
        var result = await pledgeService.CapturePledgeAsync(
            currentUser.Id,
            orderId);

        return Ok(result);
    }
}