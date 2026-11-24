using System.Globalization;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using FundRise.Core.DTOs.Payments;
using FundRise.Core.Service;
using FundRise.Core.Exceptions;
using Microsoft.Extensions.Configuration;

namespace FundRise.Infra.PayPal;

public class PayPalService(
    HttpClient httpClient,
    IConfiguration configuration) : IPayPalService
{
    public async Task<string> GetAccessTokenAsync()
    {
        string clientId = configuration["PayPal:ClientId"]
            ?? throw new Exception("PayPal Client ID is missing.");

        string clientSecret = configuration["PayPal:ClientSecret"]
            ?? throw new Exception("PayPal Client Secret is missing.");

        string baseUrl = configuration["PayPal:BaseUrl"]
            ?? "https://api-m.sandbox.paypal.com";

        string credentials = Convert.ToBase64String(
            Encoding.UTF8.GetBytes($"{clientId}:{clientSecret}")
        );

        using var request = new HttpRequestMessage(
            HttpMethod.Post,
            $"{baseUrl.TrimEnd('/')}/v1/oauth2/token"
        );

        request.Headers.Authorization =
            new AuthenticationHeaderValue("Basic", credentials);

        request.Content = new FormUrlEncodedContent(
            new Dictionary<string, string>
            {
                { "grant_type", "client_credentials" }
            }
        );

        using var response = await httpClient.SendAsync(request);

        response.EnsureSuccessStatusCode();

        string json = await response.Content.ReadAsStringAsync();

        using var document = JsonDocument.Parse(json);

        return document.RootElement
            .GetProperty("access_token")
            .GetString()
            ?? throw new Exception("Access token was not returned.");
    }

    public async Task<string> CreateOrderAsync()
    {
        var order = await CreateOrderAsync(10.00m);

        return order.ApprovalUrl;
    }

    public async Task<PayPalOrderResponse> CreateOrderAsync(decimal amount)
    {
        string accessToken;

        // No PayPal order has been submitted at this stage.
        try
        {
            accessToken = await GetAccessTokenAsync();
        }
        catch (Exception)
        {
            throw new PayPalOrderCreationException(
                "Unable to obtain a PayPal access token.");
        }

        string baseUrl = configuration["PayPal:BaseUrl"]
            ?? "https://api-m.sandbox.paypal.com";

        var order = new
        {
            intent = "CAPTURE",
            purchase_units = new[]
            {
                new
                {
                    amount = new
                    {
                        currency_code = "USD",
                        value = amount.ToString(
                            "0.00",
                            CultureInfo.InvariantCulture)
                    }
                }
            },
            application_context = new
            {
                return_url = "https://example.com/return",
                cancel_url = "https://example.com/cancel"
            }
        };

        string json = JsonSerializer.Serialize(order);

        using var request = new HttpRequestMessage(
            HttpMethod.Post,
            $"{baseUrl.TrimEnd('/')}/v2/checkout/orders"
        );

        request.Headers.Authorization =
            new AuthenticationHeaderValue("Bearer", accessToken);

        request.Content = new StringContent(
            json,
            Encoding.UTF8,
            "application/json"
        );

        using var response = await httpClient.SendAsync(request);

        // Handle confirmed order creation rejection.
        if (response.StatusCode == System.Net.HttpStatusCode.BadRequest ||
            response.StatusCode == System.Net.HttpStatusCode.Unauthorized ||
            response.StatusCode == System.Net.HttpStatusCode.Forbidden ||
            response.StatusCode == System.Net.HttpStatusCode.UnprocessableEntity)
        {
            throw new PayPalOrderCreationException(
                "PayPal rejected the order creation request.");
        }

        response.EnsureSuccessStatusCode();

        string responseJson =
            await response.Content.ReadAsStringAsync();

        using var document = JsonDocument.Parse(responseJson);

        string orderId = document.RootElement
            .GetProperty("id")
            .GetString()
            ?? throw new Exception("PayPal Order ID was not returned.");

        string? approveUrl = null;

        foreach (var link in document.RootElement
            .GetProperty("links").EnumerateArray())
        {
            if (link.GetProperty("rel").GetString() == "approve")
            {
                approveUrl = link.GetProperty("href").GetString();
                break;
            }
        }

        if (string.IsNullOrWhiteSpace(approveUrl))
        {
            throw new Exception(
                "PayPal approval URL was not returned.");
        }

        return new PayPalOrderResponse(orderId, approveUrl);
    }

    public async Task<string> GetOrderAsync(string orderId)
    {
        string accessToken = await GetAccessTokenAsync();

        string baseUrl = configuration["PayPal:BaseUrl"]
            ?? "https://api-m.sandbox.paypal.com";

        using var request = new HttpRequestMessage(
            HttpMethod.Get,
            $"{baseUrl.TrimEnd('/')}/v2/checkout/orders/{orderId}"
        );

        request.Headers.Authorization =
            new AuthenticationHeaderValue("Bearer", accessToken);

        using var response = await httpClient.SendAsync(request);

        response.EnsureSuccessStatusCode();

        string json = await response.Content.ReadAsStringAsync();

        using var document = JsonDocument.Parse(json);

        string status = document.RootElement
            .GetProperty("status")
            .GetString() ?? "UNKNOWN";

        return status;
    }

    public async Task<string> CaptureOrderAsync(string orderId)
    {
        string accessToken = await GetAccessTokenAsync();

        string baseUrl = configuration["PayPal:BaseUrl"]
            ?? "https://api-m.sandbox.paypal.com";

        using var request = new HttpRequestMessage(
            HttpMethod.Post,
            $"{baseUrl.TrimEnd('/')}/v2/checkout/orders/{orderId}/capture"
        );

        request.Headers.Authorization =
            new AuthenticationHeaderValue("Bearer", accessToken);

        request.Content = new StringContent(
            "",
            Encoding.UTF8,
            "application/json"
        );

        using var response = await httpClient.SendAsync(request);

        response.EnsureSuccessStatusCode();

        string json = await response.Content.ReadAsStringAsync();

        using var document = JsonDocument.Parse(json);

        string status = document.RootElement
            .GetProperty("status")
            .GetString() ?? "UNKNOWN";

        return status;
    }

    public async Task<string> GetCaptureIdAsync(string orderId)
    {
        string accessToken = await GetAccessTokenAsync();

        string baseUrl = configuration["PayPal:BaseUrl"]
            ?? "https://api-m.sandbox.paypal.com";

        using var request = new HttpRequestMessage(
            HttpMethod.Get,
            $"{baseUrl.TrimEnd('/')}/v2/checkout/orders/{orderId}"
        );

        request.Headers.Authorization =
            new AuthenticationHeaderValue("Bearer", accessToken);

        using var response = await httpClient.SendAsync(request);

        response.EnsureSuccessStatusCode();

        string json = await response.Content.ReadAsStringAsync();

        using var document = JsonDocument.Parse(json);

        string captureId = document.RootElement
            .GetProperty("purchase_units")[0]
            .GetProperty("payments")
            .GetProperty("captures")[0]
            .GetProperty("id")
            .GetString()
            ?? throw new Exception("Capture ID not found.");

        return captureId;
    }

    public async Task<string> RefundCaptureAsync(string captureId)
    {
        string accessToken = await GetAccessTokenAsync();

        string baseUrl = configuration["PayPal:BaseUrl"]
            ?? "https://api-m.sandbox.paypal.com";

        using var request = new HttpRequestMessage(
            HttpMethod.Post,
            $"{baseUrl.TrimEnd('/')}/v2/payments/captures/{captureId}/refund"
        );

        request.Headers.Authorization =
            new AuthenticationHeaderValue("Bearer", accessToken);

        request.Content = new StringContent(
            "{}",
            Encoding.UTF8,
            "application/json"
        );

        using var response = await httpClient.SendAsync(request);

        response.EnsureSuccessStatusCode();

        string json = await response.Content.ReadAsStringAsync();

        using var document = JsonDocument.Parse(json);

        string status = document.RootElement
            .GetProperty("status")
            .GetString() ?? "UNKNOWN";

        return status;
    }
}