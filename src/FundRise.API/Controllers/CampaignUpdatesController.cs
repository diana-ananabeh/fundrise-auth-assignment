using FundRise.Core.Constants;
using FundRise.Core.DTOs;
using FundRise.Core.DTOs.CampaignUpdates;
using FundRise.Core.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Controllers;

[ApiController]
[Route("api/campaigns/{campaignId:int}/updates")]
public class CampaignUpdatesController(ICampaignUpdateService updateService) : ControllerBase
{
    [HttpPost]
    [Authorize(Policy = Policies.OwnerOnly)]
    [EndpointSummary("Post a campaign update and notify followers and paid backers")]
    [ProducesResponseType(typeof(CampaignUpdateDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<CampaignUpdateDto>> Create(
        int campaignId,
        CreateCampaignUpdateRequest request,
        CancellationToken ct)
    {
        var result = await updateService.CreateAsync(campaignId, request, ct);
        return CreatedAtAction(nameof(GetAll), new { campaignId }, result);
    }

    [HttpGet]
    [AllowAnonymous]
    [EndpointSummary("List paginated updates (non-public campaigns: owner and Admin only)")]
    [ProducesResponseType(typeof(PagedResult<CampaignUpdateDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<PagedResult<CampaignUpdateDto>>> GetAll(
        int campaignId,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        CancellationToken ct = default)
    {
        var safePage = Math.Max(1, page);
        var safePageSize = Math.Clamp(pageSize, 1, 50);

        var result = await updateService.GetByCampaignIdAsync(campaignId, safePage, safePageSize, ct);
        return Ok(result);
    }
}