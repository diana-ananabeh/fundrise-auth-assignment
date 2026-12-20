using FundRise.Core.DTOs.Campaigns;
using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Core.Mappings;
using Xunit;

namespace FundRise.Tests;

public class CampaignResponsePolish03Tests
{
    [Fact]
    public void ToResponse_PopulatesRaisedAmount_BackersCount_CategoryName_And_PercentFunded()
    {
        var campaign = new Campaign
        {
            Id = 42,
            Title = "Solar for Schools",
            Summary = "Bring solar panels to rural schools",
            Story = "Long story…",
            CategoryId = 3,
            Goal = 10_000m,
            DurationDays = 30,
            CoverImageUrl = null,
            Status = CampaignStatus.Live,
            CreatedAt = DateTime.UtcNow.AddDays(-10),
            SubmittedAt = DateTime.UtcNow.AddDays(-9),
            LaunchedAt = DateTime.UtcNow.AddDays(-8),
            EndDate = DateTime.UtcNow.AddDays(22),
            DecisionReason = null,
            RaisedAmount = 2_500m,
            BackersCount = 17,
            Category = new Category { Id = 3, Name = "Education" }
        };

        var response = campaign.ToResponse();

        Assert.Equal(2_500m, response.RaisedAmount);
        Assert.Equal(17, response.BackersCount);
        Assert.Equal("Education", response.CategoryName);
        Assert.Equal(25.0m, response.PercentFunded); // 2500 / 10000 * 100 = 25.0
    }

    [Fact]
    public void ToResponse_WhenCategoryIsNull_CategoryNameIsNull()
    {
        var campaign = new Campaign
        {
            Id = 1,
            Title = "Draft",
            Summary = "s",
            Story = "s",
            CategoryId = 1,
            Goal = 100m,
            DurationDays = 14,
            Status = CampaignStatus.Draft,
            CreatedAt = DateTime.UtcNow,
            RaisedAmount = 0m,
            BackersCount = 0,
            Category = null
        };

        var response = campaign.ToResponse();

        Assert.Null(response.CategoryName);
        Assert.Equal(0m, response.RaisedAmount);
        Assert.Equal(0, response.BackersCount);
        Assert.Equal(0m, response.PercentFunded);
    }

    [Fact]
    public void CampaignResponse_PercentFunded_MatchesListItemStyle()
    {
        // Goal == 0 → 0
        var zeroGoal = new CampaignResponse(
            1, "t", "s", "st", 1, 0m, 30, null,
            CampaignStatus.Live, DateTime.UtcNow, null, null, null, null,
            RaisedAmount: 50m, BackersCount: 2, CategoryName: "Cat");
        Assert.Equal(0m, zeroGoal.PercentFunded);

        // Normal rounding to 1 decimal
        var partial = new CampaignResponse(
            2, "t", "s", "st", 1, 1000m, 30, null,
            CampaignStatus.Live, DateTime.UtcNow, null, null, null, null,
            RaisedAmount: 333m, BackersCount: 5, CategoryName: "Cat");
        Assert.Equal(33.3m, partial.PercentFunded);

        // Over-funded still reports > 100
        var over = new CampaignResponse(
            3, "t", "s", "st", 1, 100m, 30, null,
            CampaignStatus.Live, DateTime.UtcNow, null, null, null, null,
            RaisedAmount: 150m, BackersCount: 10, CategoryName: "Cat");
        Assert.Equal(150.0m, over.PercentFunded);
    }

    [Fact]
    public void CampaignResponse_DefaultParameters_KeepExistingCallSitesWorking()
    {
        // Old-style construction (no raised/backers/category) must still compile and default correctly
        var response = new CampaignResponse(
            99,
            "Legacy",
            "sum",
            "story",
            2,
            5000m,
            45,
            null,
            CampaignStatus.PendingReview,
            DateTime.UtcNow,
            DateTime.UtcNow,
            null,
            null,
            null);

        Assert.Equal(0m, response.RaisedAmount);
        Assert.Equal(0, response.BackersCount);
        Assert.Null(response.CategoryName);
        Assert.Equal(0m, response.PercentFunded);
    }
}