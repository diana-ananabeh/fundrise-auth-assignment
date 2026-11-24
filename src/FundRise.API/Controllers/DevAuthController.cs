using FundRise.Core.Constants;
using FundRise.Core.Exceptions;
using FundRise.Core.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Controllers;

// TEMPORARY. Until the real login (FR-02) exists, this gives everyone a token for any role,
// so you can test role-protected endpoints in Swagger.
// DELETE THIS FILE in the FR-02 pull request.
[ApiController]
[Route("api/dev")]
public class DevAuthController(
    ITokenService tokens, ICurrentUser currentUser, IWebHostEnvironment env) : ControllerBase
{
    private static readonly string[] ValidRoles = [Roles.Admin, Roles.CampaignOwner, Roles.Backer];

    // Step 1: get a token. Copy it, click Authorize, paste it.
    [HttpPost("token")]
    [AllowAnonymous]
    public ActionResult<object> CreateToken(string role = Roles.Admin, int userId = 1)
    {
        if (!env.IsDevelopment()) return NotFound();

        if (!ValidRoles.Contains(role))
            throw new BadRequestException($"Role must be one of: {string.Join(", ", ValidRoles)}.");

        var (token, expiresAt) = tokens.CreateToken(userId, $"{role.ToLowerInvariant()}@dev.local", role);
        return Ok(new { token, expiresAt });
    }

    // Any logged-in user
    [HttpGet("whoami")]
    [Authorize]
    public ActionResult<object> WhoAmI()
        => Ok(new { currentUser.Id, currentUser.Email, currentUser.Role });

    [HttpGet("admin-only")]
    [Authorize(Policy = Policies.AdminOnly)]
    public IActionResult AdminOnly() => Ok("You are an Admin.");

    [HttpGet("owner-only")]
    [Authorize(Policy = Policies.OwnerOnly)]
    public IActionResult OwnerOnly() => Ok("You are a Campaign Owner.");

    [HttpGet("can-back")]
    [Authorize(Policy = Policies.CanBack)]
    public IActionResult CanBack() => Ok("You can back and follow campaigns.");
}
