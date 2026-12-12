using FundRise.Core.Constants;
using FundRise.Core.DTOs.Comments;
using FundRise.Core.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Controllers;

[ApiController]
[Route("api/comments")]
[Authorize(Policy = Policies.OwnerOnly)]
public class CommentRepliesController(
    ICommentService commentService)
    : ControllerBase
{
    [HttpPost("{id:int}/reply")]
    [EndpointSummary("Reply to a campaign comment (Campaign owner only)")]
    [ProducesResponseType(
        typeof(CommentResponse),
        StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<CommentResponse>> Reply(
        int id,
        [FromBody] CreateReplyRequest request,
        CancellationToken ct)
    {
        var result = await commentService.ReplyAsync(
            id,
            request,
            ct);

        return CreatedAtAction(
            nameof(CommentsController.GetAll),
            "Comments",
            new { campaignId = result.CampaignId },
            result);
    }
}
