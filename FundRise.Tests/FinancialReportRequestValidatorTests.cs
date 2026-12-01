using FundRise.Core.DTOs.Reports;
using FundRise.Core.Validators;
using Xunit;

namespace FundRise.Tests;

public class FinancialReportRequestValidatorTests
{
    private readonly FinancialReportRequestValidator _validator = new();

    [Fact]
    public void Validate_ValidDateRange_IsValid()
    {
        var request = new FinancialReportRequest
        {
            StartDate = new DateOnly(2026, 5, 1),
            EndDate = new DateOnly(2026, 11, 30)
        };

        var result = _validator.Validate(request);

        Assert.True(result.IsValid);
    }

    [Fact]
    public void Validate_SameStartAndEndDate_IsValid()
    {
        var request = new FinancialReportRequest
        {
            StartDate = new DateOnly(2026, 10, 1),
            EndDate = new DateOnly(2026, 10, 1)
        };

        var result = _validator.Validate(request);

        Assert.True(result.IsValid);
    }

    [Fact]
    public void Validate_MissingStartDate_IsInvalid()
    {
        var request = new FinancialReportRequest
        {
            StartDate = null,
            EndDate = new DateOnly(2026, 11, 30)
        };

        var result = _validator.Validate(request);

        Assert.False(result.IsValid);

        Assert.Contains(result.Errors,
            error => error.PropertyName == "StartDate");
    }

    [Fact]
    public void Validate_MissingEndDate_IsInvalid()
    {
        var request = new FinancialReportRequest
        {
            StartDate = new DateOnly(2026, 5, 1),
            EndDate = null
        };

        var result = _validator.Validate(request);

        Assert.False(result.IsValid);

        Assert.Contains(result.Errors,
            error => error.PropertyName == "EndDate");
    }

    [Fact]
    public void Validate_BothDatesMissing_IsInvalid()
    {
        var request = new FinancialReportRequest();

        var result = _validator.Validate(request);

        Assert.False(result.IsValid);

        Assert.Contains(result.Errors,
            error => error.PropertyName == "StartDate");

        Assert.Contains(result.Errors,
            error => error.PropertyName == "EndDate");
    }

    [Fact]
    public void Validate_EndDateBeforeStartDate_IsInvalid()
    {
        var request = new FinancialReportRequest
        {
            StartDate = new DateOnly(2026, 11, 30),
            EndDate = new DateOnly(2026, 5, 1)
        };

        var result = _validator.Validate(request);

        Assert.False(result.IsValid);

        Assert.Contains(result.Errors,
            error => error.PropertyName == "EndDate");
    }

    [Fact]
    public void Validate_MaximumEndDate_IsInvalid()
    {
        var request = new FinancialReportRequest
        {
            StartDate = new DateOnly(2026, 5, 1),
            EndDate = DateOnly.MaxValue
        };

        var result = _validator.Validate(request);

        Assert.False(result.IsValid);

        Assert.Contains(result.Errors,
            error => error.PropertyName == "EndDate");
    }
}