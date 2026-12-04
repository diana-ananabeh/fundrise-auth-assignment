using FundRise.Core.Constants;
using FundRise.Core.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Controllers;

[ApiController]
[Route("api/admin/jobs")]
[Authorize(Policy = Policies.AdminOnly)]
public class AdminJobsController(IJobTrigger jobTrigger) : ControllerBase
{
    /// <summary>
    /// Run a recurring job now (for the demo). Valid ids: close-ended-campaigns, ending-soon, cleanup-pending-pledges.
    /// </summary>
    [HttpPost("{jobId}/trigger")]
    [EndpointSummary("Trigger a recurring background job (Admin)")]
    [ProducesResponseType(StatusCodes.Status202Accepted)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Trigger(string jobId, CancellationToken cancellationToken)
    {
        await jobTrigger.TriggerAsync(jobId, cancellationToken);

        // 202 Accepted: the job is queued; Hangfire runs it a moment later.
        return Accepted(new { jobId, message = "Job queued. Check the console log or /hangfire." });
    }
}
