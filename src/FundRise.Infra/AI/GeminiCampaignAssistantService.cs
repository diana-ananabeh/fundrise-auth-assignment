using FundRise.Core.DTOs.AI;
using FundRise.Core.Exceptions;
using FundRise.Core.Service;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace FundRise.Infra.AI;

public sealed class GeminiCampaignAssistantService(
    HttpClient httpClient,
    IOptions<AiSettings> options,
    ILogger<GeminiCampaignAssistantService> logger) : IAiCampaignAssistantService
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        PropertyNameCaseInsensitive = true
    };

    private readonly AiSettings _settings = options.Value;

    public async Task<GenerateCampaignDraftResponse> GenerateDraftAsync(
        GenerateCampaignDraftRequest request,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(_settings.ApiKey))
        {
            throw new AiServiceUnavailableException(
                "AI assistant is not configured. Set AiSettings:ApiKey in user-secrets.");
        }

        var endpoint = $"{_settings.BaseUrl.TrimEnd('/')}/models/{_settings.Model}:generateContent";

        using var httpRequest = new HttpRequestMessage(HttpMethod.Post, endpoint);
        httpRequest.Headers.Add("x-goog-api-key", _settings.ApiKey);
        httpRequest.Content = JsonContent.Create(BuildGeminiPayload(request), options: JsonOptions);

        using var httpResponse = await httpClient.SendAsync(httpRequest, cancellationToken);

        if (!httpResponse.IsSuccessStatusCode)
        {
            var errorBody = await httpResponse.Content.ReadAsStringAsync(cancellationToken);
            logger.LogWarning("Gemini API returned {StatusCode}: {ErrorBody}",(int)httpResponse.StatusCode,errorBody);

            if (httpResponse.StatusCode == HttpStatusCode.TooManyRequests)
            {
                throw new AiRateLimitException(
                    "AI rate limit reached on free tier. Please wait a few seconds and try again.");
            }

            throw new AiServiceUnavailableException("AI provider could not generate a campaign draft right now.");
        }

        var geminiEnvelope = await httpResponse.Content.ReadFromJsonAsync<GeminiGenerateResponse>(JsonOptions,cancellationToken);

        var rawJsonText = geminiEnvelope?
            .Candidates?
            .FirstOrDefault()?
            .Content?
            .Parts?
            .FirstOrDefault()?
            .Text;

        if (string.IsNullOrWhiteSpace(rawJsonText))
        {
            throw new AiServiceUnavailableException("AI provider returned an empty response.");
        }

        var draft = JsonSerializer.Deserialize<GenerateCampaignDraftResponse>(rawJsonText, JsonOptions);

        return draft ?? throw new AiServiceUnavailableException("AI response could not be parsed.");
    }

    private static object BuildGeminiPayload(GenerateCampaignDraftRequest request)
    {
        var categories = request.AvailableCategories is { Count: > 0 }
            ? request.AvailableCategories
            : ["Community", "Education", "Health", "Environment", "Technology"];

        var categoriesListText = string.Join(", ", categories);

        var categoryHint = string.IsNullOrWhiteSpace(request.CategoryName)
            ? $"Choose the single best matching category from this exact list: [{categoriesListText}]."
            : $"Creator pre-selected '{request.CategoryName.Trim()}', or choose a better match from: [{categoriesListText}].";

        var goalHint = request.TargetAmount.HasValue
            ? $"Creator's target funding goal: ${request.TargetAmount.Value:0.##} USD."
            : "Suggest a realistic funding goal in USD between $500 and $25,000.";

        var toneText = string.IsNullOrWhiteSpace(request.Tone)
            ? "Professional and inspiring"
            : request.Tone.Trim();

        var systemPrompt =
            "You are a crowdfunding campaign strategist for FundRise-04, a creator & backer crowdfunding platform " +
            "(NOT a charity or donation site). Write persuasive, realistic project copy with clear deliverables, " +
            "project milestones, and tangible backer reward tiers. " +
            "CRITICAL LANGUAGE RULE: Detect the language of the user's Project Idea. If it is written in Arabic, " +
            "write ALL generated text values (title, tagline, description, and reward tier titles/descriptions) in clear, natural Modern Standard Arabic. " +
            "If it is written in English, write them in English. " +
            "EXCEPTION FOR CATEGORY: Always return suggestedCategoryName strictly in English matching one of the provided category names. " +
            "Keep all JSON property keys strictly in English matching the schema.";

        var userPrompt =
            $"Project Idea: {request.IdeaSummary.Trim()}\n" +
            $"{categoryHint}\n" +
            $"{goalHint}\n" +
            $"Desired Tone: {toneText}\n\n" +
            "Generate:\n" +
            "1. A catchy campaign title (max 80 chars).\n" +
            "2. A punchy 1-sentence tagline (max 140 chars).\n" +
            "3. A structured campaign description (2-3 short paragraphs covering the problem/vision, how funds will be used across milestones, and why backers should join early).\n" +
            "4. A realistic recommended goal amount in USD.\n" +
            $"5. The exact English category name from [{categoriesListText}] that best fits this idea.\n" +
            "6. Exactly 3 progressive backer reward tiers (Early Bird, Core Supporter, VIP/Collector) with realistic pledge amounts and delivery days.";

        return new
        {
            systemInstruction = new
            {
                parts = new[] { new { text = systemPrompt } }
            },
            contents = new[]
            {
                new
                {
                    role = "user",
                    parts = new[] { new { text = userPrompt } }
                }
            },
            generationConfig = new
            {
                temperature = 0.7,
                responseMimeType = "application/json",
                responseSchema = new
                {
                    type = "OBJECT",
                    properties = new
                    {
                        suggestedTitle = new { type = "STRING" },
                        suggestedShortTagline = new { type = "STRING" },
                        suggestedDescription = new { type = "STRING" },
                        recommendedGoalAmount = new { type = "NUMBER" },
                        suggestedCategoryName = new { type = "STRING" },
                        suggestedRewardTiers = new
                        {
                            type = "ARRAY",
                            items = new
                            {
                                type = "OBJECT",
                                properties = new
                                {
                                    title = new { type = "STRING" },
                                    minimumPledgeAmount = new { type = "NUMBER" },
                                    description = new { type = "STRING" },
                                    estimatedDeliveryDays = new { type = "INTEGER" }
                                },
                                required = new[]
                                {
                                    "title",
                                    "minimumPledgeAmount",
                                    "description",
                                    "estimatedDeliveryDays"
                                }
                            }
                        }
                    },
                    required = new[]
                    {
                        "suggestedTitle",
                        "suggestedShortTagline",
                        "suggestedDescription",
                        "recommendedGoalAmount",
                        "suggestedCategoryName",
                        "suggestedRewardTiers"
                    }
                }
            }
        };
    }


    private sealed record GeminiGenerateResponse(
        [property: JsonPropertyName("candidates")] List<GeminiCandidate>? Candidates);

    private sealed record GeminiCandidate(
        [property: JsonPropertyName("content")] GeminiContent? Content);

    private sealed record GeminiContent(
        [property: JsonPropertyName("parts")] List<GeminiPart>? Parts);

    private sealed record GeminiPart(
        [property: JsonPropertyName("text")] string? Text);
}
