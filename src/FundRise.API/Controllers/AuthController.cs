using FundRise.Core.Constants;
using FundRise.Core.DTOs.Auth;
using FundRise.Core.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController(IAuthService authService)
    : ControllerBase
{
    // Register a new user with the default Backer role.
    [AllowAnonymous]
    [HttpPost("register")]
    //These attributes tell Swagger which HTTP status codes each endpoint can return
    [ProducesResponseType(typeof(RegisterResponse), 201)]
    [ProducesResponseType(400)]
    [ProducesResponseType(409)]
    public async Task<ActionResult<RegisterResponse>> Register(
        RegisterRequest request)
    {
        var response = await authService.RegisterAsync(request);

        return StatusCode(StatusCodes.Status201Created, response);
    }
    //login auth 
    // Authenticate a user and return a JWT.
    [AllowAnonymous]
    [HttpPost("login")]
    [ProducesResponseType(typeof(LoginResponse), 200)]
    [ProducesResponseType(400)]
    [ProducesResponseType(401)]
    public async Task<ActionResult<LoginResponse>> Login(
        LoginRequest request)
    {
        var response = await authService.LoginAsync(request);

        return Ok(response);
    }
    // Upgrade the current Backer to Campaign Owner.
    [Authorize(Roles = Roles.Backer)]
    [HttpPost("request-owner")]
    [ProducesResponseType(typeof(OwnerUpgradeResponse), 200)]
    //These attributes tell Swagger which HTTP status codes each endpoint can return
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    [ProducesResponseType(404)]
    public async Task<ActionResult<OwnerUpgradeResponse>>
        RequestOwnerRole()
    {
        var response = await authService.RequestOwnerRoleAsync();

        return Ok(response);
    }

    [AllowAnonymous]
    [HttpPost("forgot-password")]
    [ProducesResponseType(typeof(MessageResponse), 200)]
    public async Task<ActionResult<MessageResponse>> ForgotPassword(
        ForgotPasswordRequest request,
        CancellationToken cancellationToken)
    {
        var response = await authService.ForgotPasswordAsync(request, cancellationToken);
        return Ok(response);
    }

    [AllowAnonymous]
    [HttpPost("reset-password")]
    [ProducesResponseType(typeof(MessageResponse), 200)]
    [ProducesResponseType(400)]
    public async Task<ActionResult<MessageResponse>> ResetPassword(
        ResetPasswordRequest request,
        CancellationToken cancellationToken)
    {
        var response = await authService.ResetPasswordAsync(request, cancellationToken);
        return Ok(response);
    }
}