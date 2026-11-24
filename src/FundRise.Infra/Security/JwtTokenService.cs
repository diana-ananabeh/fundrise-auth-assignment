using System.Security.Claims;
using System.Text;
using FundRise.Core.Security;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace FundRise.Infra.Security;

public class JwtTokenService(IOptions<JwtSettings> options) : ITokenService
{
    public (string Token, DateTime ExpiresAt) CreateToken(int userId, string email, string role)
    {
        var jwt = options.Value;
        var expiresAt = DateTime.UtcNow.AddHours(jwt.ExpiresInHours);

        var descriptor = new SecurityTokenDescriptor
        {
            Issuer = jwt.Issuer,
            Audience = jwt.Audience,
            Expires = expiresAt,

            // The payload. Anyone can READ these claims, so never put secrets in here.
            Subject = new ClaimsIdentity(
            [
                new Claim(ClaimTypes.NameIdentifier, userId.ToString()),
                new Claim(ClaimTypes.Email, email),
                new Claim(ClaimTypes.Role, role)
            ]),

            // The signature: only the server knows the key, so nobody can forge a token
            SigningCredentials = new SigningCredentials(
                new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Key)),
                SecurityAlgorithms.HmacSha256)
        };

        return (new JsonWebTokenHandler().CreateToken(descriptor), expiresAt);
    }
}
