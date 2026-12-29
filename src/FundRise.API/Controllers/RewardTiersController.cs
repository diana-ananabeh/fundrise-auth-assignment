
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

    [HttpPut("{rewardTierId:int}")]
    public async Task<ActionResult<RewardTierResponse>> Update(
        int campaignId,
        int rewardTierId,
        UpdateRewardTierRequest request)
    {
        var rewardTier = await rewardTierService.UpdateAsync(
            campaignId,
            rewardTierId,
            request);

        return Ok(rewardTier);
    }

    [HttpDelete("{rewardTierId:int}")]
    public async Task<IActionResult> Delete(
        int campaignId,
        int rewardTierId)
    {
        await rewardTierService.DeleteAsync(
            campaignId,
            rewardTierId);

        return NoContent();
    }
}
