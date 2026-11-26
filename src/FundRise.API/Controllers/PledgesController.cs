using FundRise.Core.Constants;
using FundRise.Core.DTOs.Payments;
using FundRise.Core.Security;
using FundRise.Core.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Controllers;

[ApiController]
[Route("api/pledges")]
[Authorize(Policy = Policies.CanBack)]
public class PledgesController(
    IPledgeService pledgeService,
    ICurrentUser currentUser) : ControllerBase
{
    // FR-16: Create pledge
    // FR-19: Document pledge rules and error responses
    [HttpPost]
    [ProducesResponseType(typeof(CreatePledgeResponse), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<CreatePledgeResponse>> Create(
        CreatePledgeRequest request)
    {
        var result = await pledgeService
            .CreatePledgeAsync(currentUser.Id, request);

        return StatusCode(
            StatusCodes.Status201Created,
            result);
    }

    // FR-18: Get current backer's pledges
    [HttpGet("my")]
    public async Task<ActionResult<List<MyPledgeResponse>>> GetMyPledges()
    {
        var result = await pledgeService
            .GetMyPledgesAsync(currentUser.Id);

        return Ok(result);
    }

    // FR-18: Download payment receipt as PDF
    [HttpGet("{pledgeId:int}/receipt")]
    public async Task<IActionResult> DownloadReceipt(int pledgeId)
    {
        var pdf = await pledgeService
            .GetReceiptAsync(pledgeId, currentUser.Id);

        return File(
            pdf,
            "application/pdf",
            $"receipt-{pledgeId}.pdf");
    }
}