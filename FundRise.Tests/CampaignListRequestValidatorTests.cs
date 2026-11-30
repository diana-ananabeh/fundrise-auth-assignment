using FundRise.Core.DTOs.Campaigns;
using FundRise.Core.Enums;
using FundRise.Core.Validators;
using Xunit;

namespace FundRise.Tests;

public class CampaignListRequestValidatorTests
{
    private readonly CampaignListRequestValidator _validator = new();

    private static CampaignListRequest Request(
        string? search = null,
        int? categoryId = null,
        CampaignStatus? status = null,
        bool endingSoon = false,
        CampaignSort sort = CampaignSort.Newest)
        => new(search, categoryId, status, endingSoon, sort);

    [Fact]
    public void NoFilters_IsValid()
    {
        Assert.True(_validator.Validate(Request()).IsValid);
    }

    [Theory]
    [InlineData(CampaignStatus.Live)]
    [InlineData(CampaignStatus.Successful)]
    [InlineData(CampaignStatus.Failed)]
    public void PublicStatus_IsValid(CampaignStatus status)
    {
        Assert.True(_validator.Validate(Request(status: status)).IsValid);
    }

    [Theory]
    [InlineData(CampaignStatus.Draft)]
    [InlineData(CampaignStatus.PendingReview)]
    [InlineData(CampaignStatus.Rejected)]
    [InlineData(CampaignStatus.Cancelled)]
    public void NonPublicStatus_IsInvalid(CampaignStatus status)
    {
        Assert.False(_validator.Validate(Request(status: status)).IsValid);
    }

    [Fact]
    public void SearchLongerThanLimit_IsInvalid()
    {
        Assert.False(_validator.Validate(Request(search: new string('a', 101))).IsValid);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-5)]
    public void CategoryIdBelowOne_IsInvalid(int categoryId)
    {
        Assert.False(_validator.Validate(Request(categoryId: categoryId)).IsValid);
    }

    [Fact]
    public void UnknownSort_IsInvalid()
    {
        Assert.False(_validator.Validate(Request(sort: (CampaignSort)99)).IsValid);
    }
}
