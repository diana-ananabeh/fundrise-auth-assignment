using FundRise.Core.DTOs.Campaigns;
using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Core.Mappings;
using Xunit;

namespace FundRise.Tests;

// Pure unit tests (no database) for CampaignResponse / CampaignMappings.
// The repository and service tests that need PostgreSQL are in
// CampaignRepositoryPostgresTests and CampaignServiceCategoryNamePostgresTests.
public class CampaignMappingsTests
{
    private static Campaign CreateCampaign(
        decimal goal = 10_000m,
        decimal raisedAmount = 2_500m,
        int backersCount = 17,
        Category? category = null) => new()
        {
            Id = 42,
            Title = "Solar for Schools",
            Summary = "Bring solar panels to rural schools",
            Story = "Long story…",
            CategoryId = 3,
            Goal = goal,
            DurationDays = 30,
            CoverImageUrl = null,
            Status = CampaignStatus.Live,
            CreatedAt = DateTime.UtcNow.AddDays(-10),
            SubmittedAt = DateTime.UtcNow.AddDays(-9),
            LaunchedAt = DateTime.UtcNow.AddDays(-8),
            EndDate = DateTime.UtcNow.AddDays(22),
            DecisionReason = null,
            RaisedAmount = raisedAmount,
            BackersCount = backersCount,
            Category = category
        };

    [Fact]
    public void ToResponse_PopulatesRaisedAmount_BackersCount_CategoryName_And_PercentFunded()
    {
        var campaign = CreateCampaign(category: new Category { Id = 3, Name = "Education" });

        var response = campaign.ToResponse();

        Assert.Equal(2_500m, response.RaisedAmount);
        Assert.Equal(17, response.BackersCount);
        Assert.Equal("Education", response.CategoryName);
        Assert.Equal(25.0m, response.PercentFunded); // 2500 / 10000 * 100 = 25.0
    }

    [Fact]
    public void ToResponse_WhenCategoryIsNull_CategoryNameIsNull()
    {
        var campaign = CreateCampaign(goal: 100m, raisedAmount: 0m, backersCount: 0, category: null);

        var response = campaign.ToResponse();

        Assert.Null(response.CategoryName);
        Assert.Equal(0m, response.RaisedAmount);
        Assert.Equal(0, response.BackersCount);
        Assert.Equal(0m, response.PercentFunded);
    }

    // O1: the EF queries use ToResponseExpression and ToResponse runs the same expression
    // in memory, so both must give the same answer for the same campaign.
    [Fact]
    public void ToResponseExpression_GivesTheSameResultAsToResponse()
    {
        var campaign = CreateCampaign(category: new Category { Id = 3, Name = "Education" });

        var fromExpression = CampaignMappings.ToResponseExpression.Compile()(campaign);

        Assert.Equal(campaign.ToResponse(), fromExpression);
    }

    // O4: compare directly with CampaignListItemResponse, the card the public list uses.
    [Theory]
    [InlineData(0, 50, "no goal")]
    [InlineData(1000, 333, "rounds to 1 decimal")]
    [InlineData(300, 200, "rounds up")]
    [InlineData(100, 150, "over-funded is above 100")]
    [InlineData(1000, 0, "nothing raised")]
    public void CampaignResponse_PercentFunded_MatchesListItemResponse(
        int goal, int raisedAmount, string scenario)
    {
        var response = new CampaignResponse(
            1, "t", "s", "st", 1, goal, 30, null,
            CampaignStatus.Live, DateTime.UtcNow, null, null, null, null,
            raisedAmount, 2, "Cat");

        var listItem = new CampaignListItemResponse(
            1, "t", "s", null, 1, "Cat", "Owner",
            goal, raisedAmount, 2, CampaignStatus.Live, null);

        Assert.Equal(listItem.PercentFunded, response.PercentFunded);
    }

    [Theory]
    [InlineData(0, 50, 0.0)]
    [InlineData(1000, 333, 33.3)]
    [InlineData(100, 150, 150.0)]
    public void CampaignFunding_PercentFunded_KnownValues(
        int goal, int raisedAmount, double expected)
    {
        Assert.Equal((decimal)expected, CampaignFunding.PercentFunded(raisedAmount, goal));
    }
}
