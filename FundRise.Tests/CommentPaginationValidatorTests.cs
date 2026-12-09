using FluentValidation.TestHelper;
using FundRise.Core.DTOs.Comments;
using FundRise.Core.Validators;

namespace FundRise.Tests;

public class CommentPaginationValidatorTests
{
    private readonly CommentPaginationValidator
        _validator = new();

    [Fact]
    public void DefaultPagination_PassesValidation()
    {
        var request = new CommentPaginationRequest();

        var result = _validator.TestValidate(request);

        result.ShouldNotHaveAnyValidationErrors();

        Assert.Equal(1, request.Page);
        Assert.Equal(10, request.PageSize);
    }

    [Theory]
    [InlineData(1, 1)]
    [InlineData(1, 10)]
    [InlineData(2, 20)]
    [InlineData(1, 50)]
    [InlineData(int.MaxValue, 50)]
    public void ValidPagination_PassesValidation(
        int page,
        int pageSize)
    {
        var request = new CommentPaginationRequest(
            page,
            pageSize);

        var result = _validator.TestValidate(request);

        result.ShouldNotHaveAnyValidationErrors();
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(-100)]
    [InlineData(int.MinValue)]
    public void InvalidPage_FailsValidation(int page)
    {
        var request = new CommentPaginationRequest(
            page,
            10);

        var result = _validator.TestValidate(request);

        result.ShouldHaveValidationErrorFor(x => x.Page)
            .WithErrorMessage("Page must be at least 1.");
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(51)]
    [InlineData(500)]
    [InlineData(int.MaxValue)]
    public void InvalidPageSize_FailsValidation(int pageSize)
    {
        var request = new CommentPaginationRequest(
            1,
            pageSize);

        var result = _validator.TestValidate(request);

        result.ShouldHaveValidationErrorFor(x => x.PageSize)
            .WithErrorMessage(
                "PageSize must be between 1 and 50.");
    }

    [Fact]
    public void BothParametersInvalid_FailsValidation()
    {
        var request = new CommentPaginationRequest(
            0,
            51);

        var result = _validator.TestValidate(request);

        result.ShouldHaveValidationErrorFor(x => x.Page);

        result.ShouldHaveValidationErrorFor(x => x.PageSize);
    }
}