
using FundRise.Core.Constants;
using FundRise.Core.DTOs.Campaigns;
using FundRise.Core.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class CampaignsController(ICampaignService campaignService) : ControllerBase
{
    [Authorize(Policy = Policies.OwnerOnly)]
    [HttpPost]
    public async Task<ActionResult<CampaignResponse>> Create(
        CreateCampaignRequest request)
    {
        var campaign = await campaignService.CreateAsync(request);

        return CreatedAtAction(
            nameof(GetById),
            new { id = campaign.Id },
            campaign);
    }

    [Authorize(Policy = Policies.OwnerOnly)]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<CampaignResponse>> Update(
        int id,
        UpdateCampaignRequest request)
    {
        var campaign = await campaignService.UpdateAsync(id, request);

        return Ok(campaign);
    }

    [Authorize(Policy = Policies.OwnerOnly)]
    [HttpGet("{id:int}")]
    public async Task<ActionResult<CampaignResponse>> GetById(int id)
    {
        var campaign = await campaignService.GetByIdAsync(id);

        return Ok(campaign);
    }
}
