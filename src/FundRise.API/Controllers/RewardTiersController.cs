
using FundRise.Core.Constants;
using FundRise.Core.DTOs.RewardTiers;
using FundRise.Core.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Controllers;

[ApiController]
[Route("api/campaigns/{campaignId:int}/reward-tiers")]
[Authorize(Policy = Policies.OwnerOnly)]
public class RewardTiersController(IRewardTierService rewardTierService)
    : ControllerBase
{
    [HttpPost]
    public async Task<ActionResult<RewardTierResponse>> Create(
        int campaignId,
        CreateRewardTierRequest request)
    {
        var rewardTier = await rewardTierService.CreateAsync(
            campaignId,
            request);

        return StatusCode(StatusCodes.Status201Created, rewardTier);
    }
}

