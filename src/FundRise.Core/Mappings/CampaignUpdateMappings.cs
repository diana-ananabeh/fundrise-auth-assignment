using FundRise.Core.DTOs.CampaignUpdates;
using FundRise.Core.Entities;

namespace FundRise.Core.Mappings;

public static class CampaignUpdateMappings
{
    public static CampaignUpdateDto ToDto(this CampaignUpdate update) =>
        new(
            update.Id,
            update.CampaignId,
            update.Title,
            update.Text,
            update.ImageUrl,
            update.CreatedAt);

    public static CampaignUpdate ToEntity(this CreateCampaignUpdateRequest request, int campaignId) =>
        new()
        {
            CampaignId = campaignId,
            Title = request.Title.Trim(),
            Text = request.Text.Trim(),
            ImageUrl = string.IsNullOrWhiteSpace(request.ImageUrl) ? null : request.ImageUrl.Trim(),
            CreatedAt = DateTime.UtcNow
        };
}