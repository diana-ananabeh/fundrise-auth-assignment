
using FundRise.Core.Constants;
using FundRise.Core.DTOs.Campaigns;
using FundRise.Core.Security;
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

    [Authorize(Policy = Policies.OwnerOnly)]
    [HttpGet]
    public async Task<ActionResult<List<CampaignResponse>>> GetAll()
    {
        var campaigns = await campaignService.GetAllAsync();

        return Ok(campaigns);
    }

    [Authorize(Policy = Policies.AdminOnly)]
    [HttpGet("pending-review")]
    public async Task<ActionResult<List<CampaignResponse>>> GetPendingReview()
    {
        var campaigns = await campaignService.GetPendingReviewAsync();

        return Ok(campaigns);
    }

    [Authorize(Policy = Policies.OwnerOnly)]
    [HttpPost("{id:int}/submit")]
    public async Task<ActionResult<CampaignResponse>> Submit(int id)
    {
        var campaign = await campaignService.SubmitAsync(id);

        return Ok(campaign);
    }

    [Authorize(Policy = Policies.AdminOnly)]
    [HttpPost("{id:int}/approve")]
    public async Task<ActionResult<CampaignResponse>> Approve(int id)
    {
        var campaign = await campaignService.ApproveAsync(id);

        return Ok(campaign);
    }

    [Authorize(Policy = Policies.AdminOnly)]
    [HttpPost("{id:int}/reject")]
    public async Task<ActionResult<CampaignResponse>> Reject(
        int id,
        RejectCampaignRequest request)
    {
        var campaign = await campaignService.RejectAsync(id, request);

        return Ok(campaign);
    }

    [Authorize(Policy = Policies.OwnerOnly)]
    [HttpPost("{id:int}/resubmit")]
    public async Task<ActionResult<CampaignResponse>> Resubmit(int id)
    {
        var campaign = await campaignService.ResubmitAsync(id);

        return Ok(campaign);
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
