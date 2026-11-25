using FundRise.Core.Constants;
using FundRise.Core.DTOs.Payments;
using FundRise.Core.Security;
using FundRise.Core.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Controllers;

[ApiController]
[Route("api/pledges")]
[Authorize(Policy = Policies.CanBack)]
public class PledgesController(
    IPledgeService pledgeService,
    ICurrentUser currentUser) : ControllerBase
{
    [HttpPost]
    public async Task<ActionResult<CreatePledgeResponse>> Create(
        CreatePledgeRequest request)
    {
        var result = await pledgeService.CreatePledgeAsync(
            currentUser.Id,
            request);

        return StatusCode(StatusCodes.Status201Created, result);
    }
}