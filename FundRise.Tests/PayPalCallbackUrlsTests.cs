using FundRise.Infra.PayPal;
using Xunit;

namespace FundRise.Tests;

// INT-02: return/cancel URL resolution for PayPal Orders application_context
public class PayPalCallbackUrlsTests
{
    [Fact]
    public void ResolveReturnUrl_UsesDefaultFrontendBase_WhenNothingConfigured()
    {
        var url = PayPalCallbackUrls.ResolveReturnUrl(
            explicitReturnUrl: null,
            frontendBaseUrl: null);

        Assert.Equal("http://localhost:4200/paypal/return", url);
    }

    [Fact]
    public void ResolveCancelUrl_UsesDefaultFrontendBase_WhenNothingConfigured()
    {
        var url = PayPalCallbackUrls.ResolveCancelUrl(
            explicitCancelUrl: null,
            frontendBaseUrl: null);

        Assert.Equal("http://localhost:4200/paypal/cancel", url);
    }

    [Fact]
    public void ResolveReturnUrl_UsesFrontendBaseUrl_WhenNoExplicitOverride()
    {
        var url = PayPalCallbackUrls.ResolveReturnUrl(
            explicitReturnUrl: null,
            frontendBaseUrl: "http://localhost:4200/");

        Assert.Equal("http://localhost:4200/paypal/return", url);
    }

    [Fact]
    public void ResolveCancelUrl_UsesFrontendBaseUrl_WhenNoExplicitOverride()
    {
        var url = PayPalCallbackUrls.ResolveCancelUrl(
            explicitCancelUrl: "  ",
            frontendBaseUrl: "https://app.fundrise.local/");

        Assert.Equal("https://app.fundrise.local/paypal/cancel", url);
    }

    [Fact]
    public void ResolveReturnUrl_ExplicitOverride_WinsOverFrontendBase()
    {
        var url = PayPalCallbackUrls.ResolveReturnUrl(
            explicitReturnUrl: "https://prod.example/paypal/return/",
            frontendBaseUrl: "http://localhost:4200");

        Assert.Equal("https://prod.example/paypal/return", url);
    }

    [Fact]
    public void ResolveCancelUrl_ExplicitOverride_WinsOverFrontendBase()
    {
        var url = PayPalCallbackUrls.ResolveCancelUrl(
            explicitCancelUrl: "https://prod.example/paypal/cancel",
            frontendBaseUrl: "http://localhost:4200");

        Assert.Equal("https://prod.example/paypal/cancel", url);
    }

    [Fact]
    public void Resolve_TrimsTrailingSlashOnFrontendBase_OnlyOnce()
    {
        var url = PayPalCallbackUrls.ResolveReturnUrl(
            null,
            "http://localhost:4200///");

        // TrimEnd('/') removes all trailing slashes, then path is appended once
        Assert.Equal("http://localhost:4200/paypal/return", url);
    }
}