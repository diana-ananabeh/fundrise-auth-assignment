namespace FundRise.Infra.Email;

public class SmtpSettings
{
    public const string SectionName = "Smtp";

    public string Host { get; set; } = string.Empty;
    public int Port { get; set; } = 25;
    public string FromEmail { get; set; } = "no-reply@fundrise.local";
    public string FromName { get; set; } = "FundRise";

    // Used to turn relative links (/campaigns/5) into absolute links inside emails
    public string PublicBaseUrl { get; set; } = "http://localhost:3000";

    // SECRETS: user-secrets only, never appsettings.json
    public string? Username { get; set; }
    public string? Password { get; set; }
}
