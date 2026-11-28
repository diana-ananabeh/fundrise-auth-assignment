using FundRise.Core.Constants;
using FundRise.Core.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Controllers;

[ApiController]
[Route("api/dev/refunds")]
[Authorize(Policy = Policies.AdminOnly)]
public class DevRefundController(IRefundQueue refundQueue) : ControllerBase
{
    [HttpPost("{campaignId:int}")]
    public async Task<IActionResult> Enqueue(int campaignId)
    {
        await refundQueue.EnqueueCampaignRefundsAsync(campaignId);
        return Accepted();
    }
}