using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Comments;
using FundRise.Core.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Controllers;

[ApiController]
[Route("api/campaigns/{campaignId:int}/comments")]
public class CommentsController(ICommentService commentService)
    : ControllerBase
{
    [HttpPost]
    [Authorize]
    [EndpointSummary("Post a comment or reply on a campaign")]
    [ProducesResponseType(
        typeof(CommentResponse),
        StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<CommentResponse>> Create(
        int campaignId,
        [FromBody] CreateCommentRequest request,
        CancellationToken ct)
    {
        var result = await commentService.CreateAsync(
            campaignId,
            request,
            ct);

        return CreatedAtAction(
            nameof(GetAll),
            new { campaignId },
            result);
    }

    [HttpGet]
    [AllowAnonymous]
    [EndpointSummary("List visible campaign comments with pagination")]
    [ProducesResponseType(
        typeof(PagedResult<CommentResponse>),
        StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<PagedResult<CommentResponse>>> GetAll(
        int campaignId,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        CancellationToken ct = default)
    {
        var safePage = Math.Max(1, page);
        var safePageSize = Math.Clamp(pageSize, 1, 50);

        var result = await commentService.GetByCampaignIdAsync(
            campaignId,
            safePage,
            safePageSize,
            ct);

        return Ok(result);
    }
}
