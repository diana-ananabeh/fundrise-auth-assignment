using FundRise.Core.Constants;
using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Social;
using FundRise.Core.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Controllers;

[ApiController]
[Authorize(Policy = Policies.CanBack)]
public class FollowsController(IFollowService followService) : ControllerBase
{
    [HttpPost("api/campaigns/{campaignId:int}/follow")]
    public async Task<ActionResult<FollowCampaignResponse>> Follow(int campaignId, CancellationToken ct)
    {
        var result = await followService.FollowAsync(campaignId, ct);
        return Ok(result);
    }

    [HttpDelete("api/campaigns/{campaignId:int}/follow")]
    public async Task<IActionResult> Unfollow(int campaignId, CancellationToken ct)
    {
        await followService.UnfollowAsync(campaignId, ct);
        return NoContent();
    }

    [HttpGet("api/me/followed-campaigns")]
    public async Task<ActionResult<PagedResult<FollowedCampaignDto>>> GetMyFollowedCampaigns(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        CancellationToken ct = default)
    {
        var safePage = Math.Max(1, page);
        var safePageSize = Math.Clamp(pageSize, 1, 50);

        var result = await followService.GetMyFollowedCampaignsAsync(safePage, safePageSize, ct);
        return Ok(result);
    }
}
