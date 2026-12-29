using FundRise.Core.Constants;
using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Campaigns;
using FundRise.Core.Enums;
using FundRise.Core.Service;
using FundRise.Core.Storage;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class CampaignsController(
    ICampaignService campaignService,
    IImageService imageService) : ControllerBase
{
    [Authorize(Policy = Policies.OwnerOnly)]
    [HttpPost]
    [EndpointSummary("Create a campaign (starts as Draft)")]
    [ProducesResponseType(typeof(CampaignResponse), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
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
    [EndpointSummary("Edit my campaign (Draft or Rejected only)")]
    [ProducesResponseType(typeof(CampaignResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<CampaignResponse>> Update(
        int id,
        UpdateCampaignRequest request)
    {
        var campaign = await campaignService.UpdateAsync(id, request);

        return Ok(campaign);
    }

    // The owner sees their own campaign. An Admin can see any campaign (to review it).
    [Authorize(Policy = Policies.OwnerOrAdmin)]
    [HttpGet("{id:int}")]
    [EndpointSummary("Get one campaign (its owner or an Admin)")]
    [ProducesResponseType(typeof(CampaignResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<CampaignResponse>> GetById(int id)
    {
        var campaign = await campaignService.GetByIdAsync(id);

        return Ok(campaign);
    }

    // Moved from GET api/campaigns, which is kept free for the public list (FR-11)
    [Authorize(Policy = Policies.OwnerOnly)]
    [HttpGet("mine")]
    [EndpointSummary("List my campaigns, newest first (paged)")]
    [ProducesResponseType(typeof(PagedResult<CampaignResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<PagedResult<CampaignResponse>>> GetMine(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 50);

        var result = await campaignService.GetMyCampaignsAsync(page, pageSize);

        return Ok(result);
    }

    // ---------------------------------------------------------------
    // FR-11: Public campaign list (visitors included, no token needed)
    // ---------------------------------------------------------------

    [AllowAnonymous]
    [HttpGet]
    [EndpointSummary("Public campaign list: search, filters, sorting and paging")]
    [EndpointDescription(
        "No login needed. Only Live, Successful and Failed campaigns are returned. " +
        "search: part of the title. categoryId: one category. " +
        "status: Live, Successful or Failed (any other status gives 400). " +
        "endingSoon=true: Live campaigns ending in the next 48 hours. " +
        "sort: Newest (default), MostFunded or EndingSoon. " +
        "pageSize is at most 50.")]
    [ProducesResponseType(typeof(PagedResult<CampaignListItemResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<PagedResult<CampaignListItemResponse>>> GetPublic(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        [FromQuery] string? search = null,
        [FromQuery] int? categoryId = null,
        [FromQuery] CampaignStatus? status = null,
        [FromQuery] bool endingSoon = false,
        [FromQuery] CampaignSort sort = CampaignSort.Newest)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 50);

        var request = new CampaignListRequest(search, categoryId, status, endingSoon, sort);

        var result = await campaignService.GetPublicCampaignsAsync(page, pageSize, request);

        return Ok(result);
    }

    // ---------------------------------------------------------------
    // FR-12: Campaign details (the campaign page)
    // ---------------------------------------------------------------

    // AllowAnonymous lets a visitor open a public campaign. If a token is sent, the API still
    // reads it, so the owner and Admins can open their non-public campaigns here too.
    [AllowAnonymous]
    [HttpGet("{id:int}/details")]
    [EndpointSummary("Campaign page: story, progress, reward tiers and updates")]
    [EndpointDescription(
        "No login needed for Live, Successful and Failed campaigns. " +
        "Draft, PendingReview, Rejected and Cancelled campaigns are visible only to their owner " +
        "and to Admins: a visitor gets 401, another logged-in user gets 403. " +
        "Returns the story, amount raised, percent of goal, backers count, days left " +
        "(only a Live campaign has days left), the reward tiers with the places left " +
        "(placesLeft is null when a tier has no limit), the latest 10 updates (newest first), " +
        "OwnerId, and IsFollowing (true only when the authenticated Backer or CampaignOwner " +
        "currently follows the campaign; false for visitors and Admins).")]
    [ProducesResponseType(typeof(CampaignDetailsResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<CampaignDetailsResponse>> GetDetails(int id)
    {
        var campaign = await campaignService.GetDetailsAsync(id);

        return Ok(campaign);
    }

    // ---------------------------------------------------------------
    // FR-10: Submit, approve, reject, resubmit
    // ---------------------------------------------------------------

    [Authorize(Policy = Policies.AdminOnly)]
    [HttpGet("pending-review")]
    [EndpointSummary("Admin review queue: PendingReview campaigns, oldest first (paged)")]
    [ProducesResponseType(typeof(PagedResult<CampaignResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<PagedResult<CampaignResponse>>> GetPendingReview(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 50);

        var result = await campaignService.GetPendingReviewAsync(page, pageSize);

        return Ok(result);
    }

    [Authorize(Policy = Policies.OwnerOnly)]
    [HttpPost("{id:int}/submit")]
    [EndpointSummary("Submit my Draft campaign for review (needs at least one reward tier)")]
    [ProducesResponseType(typeof(CampaignResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<CampaignResponse>> Submit(int id)
    {
        var campaign = await campaignService.SubmitAsync(id);

        return Ok(campaign);
    }

    [Authorize(Policy = Policies.AdminOnly)]
    [HttpPost("{id:int}/approve")]
    [EndpointSummary("Approve a PendingReview campaign: it becomes Live and its end date is set")]
    [ProducesResponseType(typeof(CampaignResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<CampaignResponse>> Approve(int id)
    {
        var campaign = await campaignService.ApproveAsync(id);

        return Ok(campaign);
    }

    [Authorize(Policy = Policies.AdminOnly)]
    [HttpPost("{id:int}/reject")]
    [EndpointSummary("Reject a PendingReview campaign (a reason is required)")]
    [ProducesResponseType(typeof(CampaignResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<CampaignResponse>> Reject(
        int id,
        RejectCampaignRequest request)
    {
        var campaign = await campaignService.RejectAsync(id, request);

        return Ok(campaign);
    }

    [Authorize(Policy = Policies.AdminOnly)]
    [HttpPost("{id:int}/cancel")]
    [EndpointSummary("Cancel a Live campaign (a reason is required). Its paid pledges are refunded")]
    [ProducesResponseType(typeof(CampaignResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status502BadGateway)]
    public async Task<ActionResult<CampaignResponse>> Cancel(
    int id,
    CancelCampaignRequest request)
    {
        var campaign = await campaignService.CancelAsync(id, request);

        return Ok(campaign);
    }

    [Authorize(Policy = Policies.OwnerOnly)]
    [HttpPost("{id:int}/resubmit")]
    [EndpointSummary("Resubmit my Rejected campaign for review (after editing it)")]
    [ProducesResponseType(typeof(CampaignResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<CampaignResponse>> Resubmit(int id)
    {
        var campaign = await campaignService.ResubmitAsync(id);

        return Ok(campaign);
    }

    // Campaign Image Upload
    [Authorize(Policy = Policies.OwnerOnly)]
    [HttpPost("upload-cover")]
    [Consumes("multipart/form-data")]
    [EndpointSummary("Upload a campaign cover image")]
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
