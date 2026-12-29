using FundRise.Core.Constants;
using FundRise.Core.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Controllers;

[ApiController]
[Route("api/comments")]
[Authorize(Policy = Policies.OwnerOrAdmin)]
public class CommentModerationController(ICommentModerationService moderationService) : ControllerBase
{
    [HttpPatch("{id:int}/hide")]
    [EndpointSummary("Hide an abusive comment (CampaignOwner or Admin)")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Hide(int id, CancellationToken ct)
    {
        await moderationService.HideAsync(id, ct);
        return NoContent();
    }
}
