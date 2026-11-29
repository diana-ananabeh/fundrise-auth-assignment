
using FundRise.Core.Constants;
using FundRise.Core.DTOs.Campaigns;
using FundRise.Core.Service;
using FundRise.Core.Storage;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class CampaignsController(
    ICampaignService campaignService,
    IImageService imageService) : ControllerBase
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

    [Authorize(Roles = "Admin,CampaignOwner")]
    [HttpGet]
    public async Task<ActionResult<List<CampaignResponse>>> GetAll()
    {
        var campaigns = await campaignService.GetAllAsync();

        return Ok(campaigns);
    }

    // Campaign Image Upload
    [Authorize(Policy = Policies.OwnerOnly)]
    [HttpPost("upload-cover")]
    [Consumes("multipart/form-data")]
    public async Task<IActionResult> UploadCover(IFormFile file)
    {
        if (file is null)
            return BadRequest("Please select an image.");

        await using var stream = file.OpenReadStream();

        var imageUrl = await imageService.SaveCampaignImageAsync(
            stream,
            file.FileName,
            file.Length);

        return Ok(new { imageUrl });
    }
}
