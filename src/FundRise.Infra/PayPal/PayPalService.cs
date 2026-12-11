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
    // Get PayPal access token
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

    // PayPal Sandbox: Create test order
    public async Task<string> CreateOrderAsync()
    {
        var order = await CreateOrderAsync(10.00m);

        return order.ApprovalUrl
            ?? throw new ExternalServiceException(
                "PayPal approval URL was not returned.");
    }

    // FR-16: Create PayPal order
    public async Task<PayPalOrderResponse> CreateOrderAsync(
        decimal amount)
    {
        string accessToken;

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
                return_url = PayPalCallbackUrls.ResolveReturnUrl(
                    configuration["PayPal:ReturnUrl"],
                    configuration["Frontend:BaseUrl"]),
                cancel_url = PayPalCallbackUrls.ResolveCancelUrl(
                    configuration["PayPal:CancelUrl"],
                    configuration["Frontend:BaseUrl"])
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

        HttpResponseMessage response;

        try
        {
            response = await httpClient.SendAsync(request);
        }
        catch (HttpRequestException ex) when (
            ex.HttpRequestError ==
            HttpRequestError.NameResolutionError)
        {
            throw new PayPalOrderCreationException(
                "Unable to resolve the PayPal server.");
        }
        catch (HttpRequestException)
        {
            throw new ExternalServiceException(
                "Unable to confirm PayPal order creation.");
        }
        catch (OperationCanceledException)
        {
            throw new ExternalServiceException(
                "PayPal order creation timed out.");
        }

        using (response)
        {
            // Confirmed order creation rejection.
            if (response.StatusCode ==
                    System.Net.HttpStatusCode.BadRequest ||
                response.StatusCode ==
                    System.Net.HttpStatusCode.Unauthorized ||
                response.StatusCode ==
                    System.Net.HttpStatusCode.Forbidden ||
                response.StatusCode ==
                    System.Net.HttpStatusCode.UnprocessableEntity)
            {
                throw new PayPalOrderCreationException(
                    "PayPal rejected the order creation request.");
            }

            // Ambiguous failure: the order may already exist.
            if (!response.IsSuccessStatusCode)
            {
                throw new ExternalServiceException(
                    "Unable to confirm PayPal order creation.");
            }

            string responseJson =
                await response.Content.ReadAsStringAsync();

            using var document =
                JsonDocument.Parse(responseJson);

            var root = document.RootElement;

            if (root.ValueKind != JsonValueKind.Object ||
                !root.TryGetProperty("id", out var idElement) ||
                idElement.ValueKind != JsonValueKind.String ||
                string.IsNullOrWhiteSpace(idElement.GetString()))
            {
                throw new ExternalServiceException(
                    "PayPal Order ID was not returned.");
            }

            string orderId = idElement.GetString()!;

            string? approveUrl = null;

            if (root.TryGetProperty("links", out var links) &&
                links.ValueKind == JsonValueKind.Array)
            {
                foreach (var link in links.EnumerateArray())
                {
                    if (link.ValueKind == JsonValueKind.Object &&
                        link.TryGetProperty("rel", out var rel) &&
                        rel.ValueKind == JsonValueKind.String &&
                        rel.GetString() == "approve" &&
                        link.TryGetProperty("href", out var href) &&
                        href.ValueKind == JsonValueKind.String)
                    {
                        approveUrl = href.GetString();

                        if (!string.IsNullOrWhiteSpace(approveUrl))
                        {
                            break;
                        }
                    }
                }
            }

            // Return Order ID even if approval URL is missing.
            return new PayPalOrderResponse(
                orderId,
                approveUrl);
        }
    }

    // PayPal Sandbox: Get order status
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

    // PayPal Sandbox: Capture test order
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



    // FR-17: Capture actual pledge payment
    public async Task<PayPalCaptureResponse> CapturePaymentAsync(
        string orderId)
    {
        try
        {
            string accessToken = await GetAccessTokenAsync();

            string baseUrl = configuration["PayPal:BaseUrl"]
                ?? "https://api-m.sandbox.paypal.com";

            using var request = new HttpRequestMessage(
                HttpMethod.Post,
                $"{baseUrl.TrimEnd('/')}/v2/checkout/orders/{Uri.EscapeDataString(orderId)}/capture"
            );

            request.Headers.Authorization =
                new AuthenticationHeaderValue(
                    "Bearer",
                    accessToken);

            // Use a stable idempotency key for capture retries.
            request.Headers.Add(
                "PayPal-Request-Id",
                $"capture-{orderId}");

            request.Content = new StringContent(
                "{}",
                Encoding.UTF8,
                "application/json"
            );

            using var response =
                await httpClient.SendAsync(request);

            if (!response.IsSuccessStatusCode)
            {
                throw new ExternalServiceException(
                    "Unable to confirm PayPal payment capture.");
            }

            string json =
                await response.Content.ReadAsStringAsync();

            using var document = JsonDocument.Parse(json);

            var root = document.RootElement;

            string status = root
                .GetProperty("status")
                .GetString() ?? "UNKNOWN";

            if (status != "COMPLETED")
            {
                return new PayPalCaptureResponse(
                    status,
                    null);
            }

            var purchaseUnits =
                root.GetProperty("purchase_units");

            if (purchaseUnits.GetArrayLength() != 1)
            {
                throw new ExternalServiceException(
                    "Unexpected PayPal purchase units.");
            }

            var captures = purchaseUnits[0]
                .GetProperty("payments")
                .GetProperty("captures");

            if (captures.GetArrayLength() != 1)
            {
                throw new ExternalServiceException(
                    "Unexpected number of PayPal captures.");
            }

            var capture = captures[0];

            string captureStatus = capture
                .GetProperty("status")
                .GetString() ?? "UNKNOWN";

            string? captureId = capture
                .GetProperty("id")
                .GetString();

            if (captureStatus != "COMPLETED")
            {
                return new PayPalCaptureResponse(
                    captureStatus,
                    captureId);
            }

            if (string.IsNullOrWhiteSpace(captureId))
            {
                throw new ExternalServiceException(
                    "PayPal Capture ID was not returned.");
            }

            // FR-17: Extract captured amount and currency.
            var amountElement = capture.GetProperty("amount");

            string? amountValue = amountElement
                .GetProperty("value")
                .GetString();

            string? currency = amountElement
                .GetProperty("currency_code")
                .GetString();

            if (!decimal.TryParse(
                    amountValue,
                    NumberStyles.Number,
                    CultureInfo.InvariantCulture,
                    out decimal amount))
            {
                throw new ExternalServiceException(
                    "Invalid PayPal capture amount.");
            }

            return new PayPalCaptureResponse(
                captureStatus,
                captureId,
                amount,
                currency);
        }
        catch (Exception ex) when (
            ex is HttpRequestException ||
            ex is OperationCanceledException ||
            ex is JsonException ||
            ex is KeyNotFoundException ||
            ex is InvalidOperationException ||
            ex is IndexOutOfRangeException)
        {
            throw new ExternalServiceException(
                "Unable to confirm PayPal payment capture.");
        }
    }

    // FR-21: Refund a captured payment in full
    public async Task<PayPalRefundResponse> RefundPaymentAsync(
        string captureId,
        int pledgeId)
    {
        try
        {
            string accessToken = await GetAccessTokenAsync();

            string baseUrl = configuration["PayPal:BaseUrl"]
                ?? "https://api-m.sandbox.paypal.com";

            using var request = new HttpRequestMessage(
                HttpMethod.Post,
                $"{baseUrl.TrimEnd('/')}/v2/payments/captures/{Uri.EscapeDataString(captureId)}/refund"
            );

            request.Headers.Authorization =
                new AuthenticationHeaderValue(
                    "Bearer",
                    accessToken);

            // The pledge id is the idempotency key: if Hangfire retries the job,
            // PayPal sees the same key and never refunds the same pledge twice.
            request.Headers.Add(
                "PayPal-Request-Id",
                $"refund-pledge-{pledgeId}");

            // An empty body refunds the full captured amount.
            request.Content = new StringContent(
                "{}",
                Encoding.UTF8,
                "application/json"
            );

            using var response =
                await httpClient.SendAsync(request);

            if (!response.IsSuccessStatusCode)
            {
                throw new ExternalServiceException(
                    "PayPal did not accept the refund request.");
            }

            string json =
                await response.Content.ReadAsStringAsync();

            using var document = JsonDocument.Parse(json);

            var root = document.RootElement;

            string status = root
                .GetProperty("status")
                .GetString() ?? "UNKNOWN";

            string? refundId = root
                .GetProperty("id")
                .GetString();

            return new PayPalRefundResponse(
                status,
                refundId);
        }
        catch (Exception ex) when (
            ex is HttpRequestException ||
            ex is OperationCanceledException ||
            ex is JsonException ||
            ex is KeyNotFoundException ||
            ex is InvalidOperationException)
        {
            throw new ExternalServiceException(
                "Unable to confirm PayPal refund.");
        }
    }

    // FR-17: Retrieve existing capture for payment recovery
    public async Task<PayPalCaptureResponse> GetCaptureDetailsAsync(
        string orderId)
    {
        try
        {
            string accessToken = await GetAccessTokenAsync();

            string baseUrl = configuration["PayPal:BaseUrl"]
                ?? "https://api-m.sandbox.paypal.com";

            using var request = new HttpRequestMessage(
                HttpMethod.Get,
                $"{baseUrl.TrimEnd('/')}/v2/checkout/orders/{Uri.EscapeDataString(orderId)}"
            );

            request.Headers.Authorization =
                new AuthenticationHeaderValue(
                    "Bearer",
                    accessToken);

            using var response =
                await httpClient.SendAsync(request);

            if (!response.IsSuccessStatusCode)
            {
                throw new ExternalServiceException(
                    "Unable to retrieve PayPal order details.");
            }

            string json =
                await response.Content.ReadAsStringAsync();

            using var document = JsonDocument.Parse(json);

            var root = document.RootElement;

            string orderStatus = root
                .GetProperty("status")
                .GetString() ?? "UNKNOWN";

            var purchaseUnits =
                root.GetProperty("purchase_units");

            if (purchaseUnits.GetArrayLength() != 1)
            {
                throw new ExternalServiceException(
                    "Unexpected PayPal purchase units.");
            }

            var purchaseUnit = purchaseUnits[0];

            if (!purchaseUnit.TryGetProperty(
                    "payments",
                    out var payments) ||
                !payments.TryGetProperty(
                    "captures",
                    out var captures) ||
                captures.GetArrayLength() == 0)
            {
                if (orderStatus == "COMPLETED")
                {
                    throw new ExternalServiceException(
                        "PayPal capture details are missing.");
                }

                return new PayPalCaptureResponse(
                    orderStatus,
                    null);
            }

            if (captures.GetArrayLength() != 1)
            {
                throw new ExternalServiceException(
                    "Unexpected number of PayPal captures.");
            }

            var capture = captures[0];

            string captureStatus = capture
                .GetProperty("status")
                .GetString() ?? "UNKNOWN";

            string? captureId = capture
                .GetProperty("id")
                .GetString();

            if (string.IsNullOrWhiteSpace(captureId))
            {
                throw new ExternalServiceException(
                    "PayPal Capture ID was not returned.");
            }

            // FR-17: Extract recovered amount and currency.
            var amountElement = capture.GetProperty("amount");

            string? amountValue = amountElement
                .GetProperty("value")
                .GetString();

            string? currency = amountElement
                .GetProperty("currency_code")
                .GetString();

            if (!decimal.TryParse(
                    amountValue,
                    NumberStyles.Number,
                    CultureInfo.InvariantCulture,
                    out decimal amount))
            {
                throw new ExternalServiceException(
                    "Invalid PayPal capture amount.");
            }

            return new PayPalCaptureResponse(
                captureStatus,
                captureId,
                amount,
                currency);
        }
        catch (Exception ex) when (
            ex is HttpRequestException ||
            ex is OperationCanceledException ||
            ex is JsonException ||
            ex is KeyNotFoundException ||
            ex is InvalidOperationException ||
            ex is IndexOutOfRangeException)
        {
            throw new ExternalServiceException(
                "Unable to confirm PayPal capture details.");
        }
    }

    // PayPal Sandbox: Get capture ID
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

    // PayPal Sandbox: Refund capture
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