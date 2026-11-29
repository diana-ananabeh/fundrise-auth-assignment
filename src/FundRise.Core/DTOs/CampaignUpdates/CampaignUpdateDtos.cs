namespace FundRise.Core.DTOs.CampaignUpdates;

public record CreateCampaignUpdateRequest(
    string Title,
    string Text,
    string? ImageUrl);

public record CampaignUpdateDto(
    int Id,
    int CampaignId,
    string Title,
    string Text,
    string? ImageUrl,
    DateTime CreatedAt);
