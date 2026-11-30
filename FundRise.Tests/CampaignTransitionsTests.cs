using FundRise.Core.Enums;
using FundRise.Core.Exceptions;
using FundRise.Core.Workflow;
using Xunit;

namespace FundRise.Tests;

public class CampaignTransitionsTests
{
    [Theory]
    [InlineData(CampaignStatus.Successful)]
    [InlineData(CampaignStatus.Failed)]
    [InlineData(CampaignStatus.Cancelled)]
    public void IsFinal_ReturnsTrue_ForFinalStatuses(CampaignStatus status)
    {
        Assert.True(CampaignTransitions.IsFinal(status));
    }

    [Theory]
    [InlineData(CampaignStatus.Draft)]
    [InlineData(CampaignStatus.PendingReview)]
    [InlineData(CampaignStatus.Live)]
    [InlineData(CampaignStatus.Rejected)]
    public void IsFinal_ReturnsFalse_ForNonFinalStatuses(CampaignStatus status)
    {
        Assert.False(CampaignTransitions.IsFinal(status));
    }

    [Theory]
    [InlineData(CampaignStatus.Draft)]
    [InlineData(CampaignStatus.Rejected)]
    public void IsEditable_ReturnsTrue_ForEditableStatuses(CampaignStatus status)
    {
        Assert.True(CampaignTransitions.IsEditable(status));
    }

    [Theory]
    [InlineData(CampaignStatus.PendingReview)]
    [InlineData(CampaignStatus.Live)]
    [InlineData(CampaignStatus.Successful)]
    [InlineData(CampaignStatus.Failed)]
    [InlineData(CampaignStatus.Cancelled)]
    public void IsEditable_ReturnsFalse_ForNonEditableStatuses(CampaignStatus status)
    {
        Assert.False(CampaignTransitions.IsEditable(status));
    }

    [Fact]
    public void EnsureCanSubmit_Draft_DoesNotThrow()
    {
        CampaignTransitions.EnsureCanSubmit(CampaignStatus.Draft);
    }

    [Theory]
    [InlineData(CampaignStatus.PendingReview)]
    [InlineData(CampaignStatus.Live)]
    [InlineData(CampaignStatus.Rejected)]
    [InlineData(CampaignStatus.Successful)]
    [InlineData(CampaignStatus.Failed)]
    [InlineData(CampaignStatus.Cancelled)]
    public void EnsureCanSubmit_ThrowsForInvalidStatuses(CampaignStatus status)
    {
        Assert.Throws<BadRequestException>(
            () => CampaignTransitions.EnsureCanSubmit(status));
    }

    [Fact]
    public void EnsureCanApprove_PendingReview_DoesNotThrow()
    {
        CampaignTransitions.EnsureCanApprove(CampaignStatus.PendingReview);
    }

    [Theory]
    [InlineData(CampaignStatus.Draft)]
    [InlineData(CampaignStatus.Live)]
    [InlineData(CampaignStatus.Rejected)]
    [InlineData(CampaignStatus.Successful)]
    [InlineData(CampaignStatus.Failed)]
    [InlineData(CampaignStatus.Cancelled)]
    public void EnsureCanApprove_ThrowsForInvalidStatuses(CampaignStatus status)
    {
        Assert.Throws<BadRequestException>(
            () => CampaignTransitions.EnsureCanApprove(status));
    }

    [Fact]
    public void EnsureCanReject_PendingReview_DoesNotThrow()
    {
        CampaignTransitions.EnsureCanReject(CampaignStatus.PendingReview);
    }

    [Theory]
    [InlineData(CampaignStatus.Draft)]
    [InlineData(CampaignStatus.Live)]
    [InlineData(CampaignStatus.Rejected)]
    [InlineData(CampaignStatus.Successful)]
    [InlineData(CampaignStatus.Failed)]
    [InlineData(CampaignStatus.Cancelled)]
    public void EnsureCanReject_ThrowsForInvalidStatuses(CampaignStatus status)
    {
        Assert.Throws<BadRequestException>(
            () => CampaignTransitions.EnsureCanReject(status));
    }

    [Fact]
    public void EnsureCanResubmit_Rejected_DoesNotThrow()
    {
        CampaignTransitions.EnsureCanResubmit(CampaignStatus.Rejected);
    }

    [Theory]
    [InlineData(CampaignStatus.Draft)]
    [InlineData(CampaignStatus.PendingReview)]
    [InlineData(CampaignStatus.Live)]
    [InlineData(CampaignStatus.Successful)]
    [InlineData(CampaignStatus.Failed)]
    [InlineData(CampaignStatus.Cancelled)]
    public void EnsureCanResubmit_ThrowsForInvalidStatuses(CampaignStatus status)
    {
        Assert.Throws<BadRequestException>(
            () => CampaignTransitions.EnsureCanResubmit(status));
    }

    [Theory]
    [InlineData(CampaignStatus.Draft)]
    [InlineData(CampaignStatus.Rejected)]
    public void EnsureEditable_EditableStatuses_DoesNotThrow(CampaignStatus status)
    {
        CampaignTransitions.EnsureEditable(status);
    }

    [Theory]
    [InlineData(CampaignStatus.PendingReview)]
    [InlineData(CampaignStatus.Live)]
    [InlineData(CampaignStatus.Successful)]
    [InlineData(CampaignStatus.Failed)]
    [InlineData(CampaignStatus.Cancelled)]
    public void EnsureEditable_ThrowsForInvalidStatuses(CampaignStatus status)
    {
        Assert.Throws<BadRequestException>(
            () => CampaignTransitions.EnsureEditable(status));
    }

    [Theory]
    [InlineData(CampaignStatus.Successful)]
    [InlineData(CampaignStatus.Failed)]
    [InlineData(CampaignStatus.Cancelled)]
    public void InvalidTransition_FromFinalStatus_ExplainsThatStatusIsFinal(
        CampaignStatus status)
    {
        var exception = Assert.Throws<BadRequestException>(
            () => CampaignTransitions.EnsureCanSubmit(status));

        Assert.Contains("final status", exception.Message);
    }



    [Fact]
    public void EnsureCanCancel_Live_DoesNotThrow()
    {
        CampaignTransitions.EnsureCanCancel(CampaignStatus.Live);
    }

    [Theory]
    [InlineData(CampaignStatus.Draft)]
    [InlineData(CampaignStatus.PendingReview)]
    [InlineData(CampaignStatus.Rejected)]
    [InlineData(CampaignStatus.Successful)]
    [InlineData(CampaignStatus.Failed)]
    [InlineData(CampaignStatus.Cancelled)]
    public void EnsureCanCancel_ThrowsForInvalidStatuses(CampaignStatus status)
    {
        Assert.Throws<BadRequestException>(
            () => CampaignTransitions.EnsureCanCancel(status));
    }
}