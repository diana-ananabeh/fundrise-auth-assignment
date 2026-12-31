using System.ComponentModel.DataAnnotations;

namespace FundRise.Core.DTOs.AI;

public sealed record GenerateCampaignDraftRequest(
    [Required, MinLength(3), MaxLength(120)] string IdeaSummary,
    [MaxLength(80)] string? CategoryName,
    [Range(50, 1_000_000)] decimal? TargetAmount,
    [MaxLength(40)] string? Tone,
    IReadOnlyList<string>? AvailableCategories = null
);

public sealed record SuggestedRewardTierDto(
    string Title,
    decimal MinimumPledgeAmount,
    string Description,
    int EstimatedDeliveryDays
);

public sealed record GenerateCampaignDraftResponse(
    string SuggestedTitle,
    string SuggestedShortTagline,
    string SuggestedDescription,
    decimal RecommendedGoalAmount,
    IReadOnlyList<SuggestedRewardTierDto> SuggestedRewardTiers,
    string? SuggestedCategoryName = null
);
