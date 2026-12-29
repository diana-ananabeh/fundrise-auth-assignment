namespace FundRise.Infra.PayPal;

// INT-02: PayPal Orders v2 application_context return/cancel URLs.
// Explicit PayPal:ReturnUrl / PayPal:CancelUrl win; otherwise Frontend:BaseUrl + path.
public static class PayPalCallbackUrls
{
    public const string DefaultFrontendBaseUrl = "http://localhost:4200";
    public const string ReturnPath = "/paypal/return";
    public const string CancelPath = "/paypal/cancel";

    public static string ResolveReturnUrl(
        string? explicitReturnUrl,
        string? frontendBaseUrl)
        => Resolve(explicitReturnUrl, frontendBaseUrl, ReturnPath);

    public static string ResolveCancelUrl(
        string? explicitCancelUrl,
        string? frontendBaseUrl)
        => Resolve(explicitCancelUrl, frontendBaseUrl, CancelPath);

    private static string Resolve(
        string? explicitUrl,
        string? frontendBaseUrl,
        string path)
    {
        if (!string.IsNullOrWhiteSpace(explicitUrl))
            return explicitUrl.TrimEnd('/');

        var baseUrl = string.IsNullOrWhiteSpace(frontendBaseUrl)
            ? DefaultFrontendBaseUrl
            : frontendBaseUrl.TrimEnd('/');

        return $"{baseUrl}{path}";
    }
}