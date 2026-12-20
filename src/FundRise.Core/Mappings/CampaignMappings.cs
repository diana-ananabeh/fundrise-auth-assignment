using FundRise.Core.DTOs.Campaigns;
using FundRise.Core.Entities;

namespace FundRise.Core.Mappings;

public static class CampaignMappings
{
    public static CampaignResponse ToResponse(this Campaign campaign) => new(
        campaign.Id,
        campaign.Title,
        campaign.Summary,
        campaign.Story,
        campaign.CategoryId,
        campaign.Goal,
        campaign.DurationDays,
        campaign.CoverImageUrl,
        campaign.Status,
        campaign.CreatedAt,
        campaign.SubmittedAt,
        campaign.LaunchedAt,
        campaign.EndDate,
        campaign.DecisionReason,
        campaign.RaisedAmount,
        campaign.BackersCount,
        campaign.Category?.Name);

    public static Campaign ToEntity(this CreateCampaignRequest request) => new()
    {
        Title = request.Title,
        Summary = request.Summary,
        Story = request.Story,
        CategoryId = request.CategoryId,
        Goal = request.Goal,
        DurationDays = request.DurationDays,
        CoverImageUrl = request.CoverImageUrl
    };
}