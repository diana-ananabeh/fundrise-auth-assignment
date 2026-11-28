using System.Net;
using FundRise.Core.DTOs.Email;

namespace FundRise.Infra.Email;

public static class EmailTemplateBuilder
{
    public static EmailMessageDto Build(
        string toEmail,
        string fullName,
        string title,
        string message,
        string? link,
        string publicBaseUrl)
    {
        // Everything that comes from users/campaigns is HTML-encoded (prevents HTML injection in emails)
        var safeName = WebUtility.HtmlEncode(fullName);
        var safeTitle = WebUtility.HtmlEncode(title);
        var safeMessage = WebUtility.HtmlEncode(message).ReplaceLineEndings("<br/>");
        var button = BuildButton(link, publicBaseUrl);

        var html = $"""
            <!DOCTYPE html>
            <html>
            <body style="margin:0;padding:24px;background:#f4f6f8;font-family:Arial,Helvetica,sans-serif;color:#1f2933;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr><td align="center">
                  <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;padding:32px;">
                    <tr><td>
                      <h2 style="margin:0 0 16px;color:#0f766e;">FundRise</h2>
                      <p style="margin:0 0 8px;">Hi {safeName},</p>
                      <h3 style="margin:16px 0 8px;">{safeTitle}</h3>
                      <p style="margin:0 0 16px;line-height:1.5;">{safeMessage}</p>
                      {button}
                      <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0 12px;"/>
                      <p style="margin:0;font-size:12px;color:#6b7280;">You are receiving this because you have a FundRise account.</p>
                    </td></tr>
                  </table>
                </td></tr>
              </table>
            </body>
            </html>
            """;

        var subject = $"FundRise: {title}".ReplaceLineEndings(" ");
        return new EmailMessageDto(toEmail, subject, html);
    }

    private static string BuildButton(string? link, string publicBaseUrl)
    {
        if (string.IsNullOrWhiteSpace(link))
            return string.Empty;

        var isAbsolute = link.StartsWith("http://", StringComparison.OrdinalIgnoreCase)
                      || link.StartsWith("https://", StringComparison.OrdinalIgnoreCase);

        var url = isAbsolute
            ? link
            : $"{publicBaseUrl.TrimEnd('/')}/{link.TrimStart('/')}";

        return $"""<p style="margin:0 0 8px;"><a href="{WebUtility.HtmlEncode(url)}" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:6px;">View on FundRise</a></p>""";
    }
}