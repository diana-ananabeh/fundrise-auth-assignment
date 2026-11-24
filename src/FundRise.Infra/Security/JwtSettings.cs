namespace FundRise.Infra.Security;

// Typed settings instead of magic strings (Lecture 8).
// Issuer, Audience and ExpiresInHours live in appsettings.json. The Key lives in user-secrets.
public class JwtSettings
{
    public string Key { get; set; } = string.Empty;
    public string Issuer { get; set; } = string.Empty;
    public string Audience { get; set; } = string.Empty;
    public double ExpiresInHours { get; set; }
}
