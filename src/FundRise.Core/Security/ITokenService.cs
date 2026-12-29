namespace FundRise.Core.Security;

public interface ITokenService
{
    // We pass the three values the token needs. Our role is an entity (not a string),
    // so this avoids having to load the Role before creating a token.
    (string Token, DateTime ExpiresAt) CreateToken(int userId, string email, string role);
}
