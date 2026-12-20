using System.Linq.Expressions;
using FundRise.Core.DTOs.Campaigns;
using FundRise.Core.Entities;

namespace FundRise.Core.Mappings;

public static class CampaignMappings
{
    // The ONE place that lists every CampaignResponse argument. EF queries pass it straight
    // to Select(...) so the database does the join, and ToResponse below runs the same
    // expression in memory, so the two can never drift apart.
    // An expression tree cannot use "?.", so the category is null-checked with a conditional.
    // That also keeps ToResponse safe for a Campaign loaded without its Category.
    public static readonly Expression<Func<Campaign, CampaignResponse>> ToResponseExpression =
        c => new CampaignResponse(
            c.Id,
            c.Title,
            c.Summary,
            c.Story,
            c.CategoryId,
            c.Goal,
            c.DurationDays,
            c.CoverImageUrl,
            c.Status,
            c.CreatedAt,
            c.SubmittedAt,
            c.LaunchedAt,
            c.EndDate,
            c.DecisionReason,
            c.RaisedAmount,
            c.BackersCount,
            c.Category != null ? c.Category.Name : null);

    // Compiled once. This field must stay BELOW ToResponseExpression (static fields
    // are initialized top to bottom).
    private static readonly Func<Campaign, CampaignResponse> CompiledToResponse =
        ToResponseExpression.Compile();

    public static CampaignResponse ToResponse(this Campaign campaign)
        => CompiledToResponse(campaign);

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