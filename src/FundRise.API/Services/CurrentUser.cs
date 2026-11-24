using System.Security.Claims;
using FundRise.Core.Exceptions;
using FundRise.Core.Security;

namespace FundRise.API.Services;

// Reads the caller from the validated token (the ClaimsPrincipal of this request).
// It lives in the API project because only the API knows about HttpContext.
public class CurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    private ClaimsPrincipal? Principal => accessor.HttpContext?.User;

    public bool IsAuthenticated => Principal?.Identity?.IsAuthenticated == true;

    public int Id => int.TryParse(Principal?.FindFirstValue(ClaimTypes.NameIdentifier), out var id)
        ? id
        : throw new UnauthorizedException("You must be logged in.");

    public string Email => Principal?.FindFirstValue(ClaimTypes.Email)
        ?? throw new UnauthorizedException("You must be logged in.");

    public string Role => Principal?.FindFirstValue(ClaimTypes.Role)
        ?? throw new UnauthorizedException("You must be logged in.");

    public bool IsInRole(string role) => Principal?.IsInRole(role) == true;
}
