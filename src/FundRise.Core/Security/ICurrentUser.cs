namespace FundRise.Core.Security;

// "Who is calling?" for services. The answer comes from the signed token, never from the request body.
public interface ICurrentUser
{
    bool IsAuthenticated { get; }

    // These three throw UnauthorizedException (401) when nobody is logged in
    int Id { get; }
    string Email { get; }
    string Role { get; }

    bool IsInRole(string role);
}
