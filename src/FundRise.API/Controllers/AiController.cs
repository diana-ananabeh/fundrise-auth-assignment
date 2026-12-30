using FundRise.Core.DTOs.AI;
using FundRise.Core.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public sealed class AiController(IAiCampaignAssistantService aiAssistantService) : ControllerBase
{
    [HttpPost("campaign-draft")]
    [ProducesResponseType(typeof(GenerateCampaignDraftResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<GenerateCampaignDraftResponse>> GenerateCampaignDraft(
        [FromBody] GenerateCampaignDraftRequest request,
        CancellationToken cancellationToken)
    {
        var draft = await aiAssistantService.GenerateDraftAsync(request, cancellationToken);
        return Ok(draft);
    }
}
