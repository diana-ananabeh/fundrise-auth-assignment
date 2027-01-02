using System.Net;
using System.Text;
using System.Text.Json;
using FundRise.Core.DTOs.AI;
using FundRise.Core.Exceptions;
using FundRise.Infra.AI;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace FundRise.UnitTests.AiTests;

public sealed class GeminiCampaignAssistantServiceTests
{
    [Fact]
    public async Task GenerateDraftAsync_ValidResponse_ReturnsParsedDraftAndSendsApiKeyHeader()
    {
        // Arrange
        var expectedDraft = new GenerateCampaignDraftResponse(
            SuggestedTitle: "Solar Smart Irrigation Kit",
            SuggestedShortTagline: "Automated water-saving sensors for small farms.",
            SuggestedDescription: "A solar-powered soil sensor system built for sustainable farming.",
            RecommendedGoalAmount: 8500m,
            SuggestedRewardTiers:
            [
                new SuggestedRewardTierDto("Early Bird Sensor", 49m, "1 solar soil sensor unit.", 45),
                new SuggestedRewardTierDto("Farm Starter Pack", 129m, "3 sensors + mobile hub.", 60),
                new SuggestedRewardTierDto("Pro Greenhouse Kit", 299m, "8 sensors + weather station.", 75)
            ]);

        var innerJson = JsonSerializer.Serialize(expectedDraft, new JsonSerializerOptions(JsonSerializerDefaults.Web));
        var geminiEnvelopeJson = JsonSerializer.Serialize(new
        {
            candidates = new[]
            {
                new
                {
                    content = new
                    {
                        parts = new[]
                        {
                            new { text = innerJson }
                        }
                    }
                }
            }
        });

        var handler = new FakeHttpMessageHandler(_ => new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(geminiEnvelopeJson, Encoding.UTF8, "application/json")
        });

        var service = CreateService(handler, apiKey: "test-secret-key");
        var request = new GenerateCampaignDraftRequest(
            IdeaSummary: "Solar smart irrigation sensor for farmers",
            CategoryName: "Technology",
            TargetAmount: 8500m,
            Tone: "Inspiring");

        // Act
        var result = await service.GenerateDraftAsync(request);

        // Assert
        Assert.Equal("Solar Smart Irrigation Kit", result.SuggestedTitle);
        Assert.Equal(8500m, result.RecommendedGoalAmount);
        Assert.Equal(3, result.SuggestedRewardTiers.Count);
        Assert.Equal("Early Bird Sensor", result.SuggestedRewardTiers[0].Title);

        Assert.NotNull(handler.LastRequest);
        Assert.Equal(HttpMethod.Post, handler.LastRequest!.Method);
        Assert.Equal(
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
            handler.LastRequest.RequestUri!.ToString());
        Assert.True(handler.LastRequest.Headers.TryGetValues("x-goog-api-key", out var headerValues));
        Assert.Equal("test-secret-key", headerValues.Single());
    }

    [Fact]
    public async Task GenerateDraftAsync_MissingApiKey_ThrowsAiServiceUnavailableExceptionWithoutHttpCall()
    {
        // Arrange
        var handler = new FakeHttpMessageHandler(_ =>
            throw new InvalidOperationException("HTTP call should not happen when ApiKey is empty."));

        var service = CreateService(handler, apiKey: "");
        var request = new GenerateCampaignDraftRequest("Smart desk organizer", null, null, null);

        // Act & Assert
        var ex = await Assert.ThrowsAsync<AiServiceUnavailableException>(
            () => service.GenerateDraftAsync(request));

        Assert.Contains("not configured", ex.Message, StringComparison.OrdinalIgnoreCase);
        Assert.Null(handler.LastRequest);
    }

    [Fact]
    public async Task GenerateDraftAsync_RateLimit429_ThrowsAiRateLimitException()
    {
        // Arrange
        var handler = new FakeHttpMessageHandler(_ => new HttpResponseMessage(HttpStatusCode.TooManyRequests)
        {
            Content = new StringContent("{\"error\":{\"code\":429,\"message\":\"Quota exceeded\"}}")
        });

        var service = CreateService(handler, apiKey: "test-secret-key");
        var request = new GenerateCampaignDraftRequest("Smart desk organizer", null, null, null);

        // Act & Assert
        await Assert.ThrowsAsync<AiRateLimitException>(
            () => service.GenerateDraftAsync(request));
    }

    [Fact]
    public async Task GenerateDraftAsync_EmptyCandidateText_ThrowsAiServiceUnavailableException()
    {
        // Arrange
        var handler = new FakeHttpMessageHandler(_ => new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent("{\"candidates\":[]}", Encoding.UTF8, "application/json")
        });

        var service = CreateService(handler, apiKey: "test-secret-key");
        var request = new GenerateCampaignDraftRequest("Smart desk organizer", null, null, null);

        // Act & Assert
        await Assert.ThrowsAsync<AiServiceUnavailableException>(
            () => service.GenerateDraftAsync(request));
    }

    private static GeminiCampaignAssistantService CreateService(
        FakeHttpMessageHandler handler,
        string apiKey)
    {
        var httpClient = new HttpClient(handler);
        var options = Options.Create(new AiSettings
        {
            ApiKey = apiKey,
            Model = "gemini-3.8-flash",
            BaseUrl = "https://generativelanguage.googleapis.com/v1beta",
            TimeoutSeconds = 25
        });

        return new GeminiCampaignAssistantService(
            httpClient,
            options,
            NullLogger<GeminiCampaignAssistantService>.Instance);
    }

    private sealed class FakeHttpMessageHandler(
        Func<HttpRequestMessage, HttpResponseMessage> responder) : HttpMessageHandler
    {
        public HttpRequestMessage? LastRequest { get; private set; }

        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            LastRequest = request;
            return Task.FromResult(responder(request));
        }
    }
}
