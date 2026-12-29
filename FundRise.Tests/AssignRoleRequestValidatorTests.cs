using FundRise.Core.Constants;
using FundRise.Core.DTOs.Users;
using FundRise.Core.Validators;
using Xunit;

namespace FundRise.Tests;

public class AssignRoleRequestValidatorTests
{
    private readonly AssignRoleRequestValidator _validator = new();

    [Theory]
    [InlineData(Roles.Admin)]
    [InlineData(Roles.CampaignOwner)]
    [InlineData(Roles.Backer)]
    public void Validate_ReturnsValid_ForSupportedRoles(string role)
    {
        var request = new AssignRoleRequest(role);

        var result = _validator.Validate(request);

        Assert.True(result.IsValid);
    }

    [Theory]
    [InlineData("Manager")]
    [InlineData("SuperAdmin")]
    [InlineData("admin")]
    [InlineData("Campaign Owner")]
    public void Validate_ReturnsInvalid_ForUnsupportedRoles(string role)
    {
        var request = new AssignRoleRequest(role);

        var result = _validator.Validate(request);

        Assert.False(result.IsValid);

        Assert.Contains(result.Errors, error =>
            error.PropertyName == "Role" &&
            error.ErrorMessage ==
            "Role must be Admin, CampaignOwner, or Backer.");
    }

    [Theory]
    [InlineData("")]
    [InlineData(" ")]
    [InlineData(null)]
    public void Validate_ReturnsInvalid_ForEmptyRoles(string? role)
    {
        var request = new AssignRoleRequest(role!);

        var result = _validator.Validate(request);

        Assert.False(result.IsValid);

        Assert.Contains(result.Errors, error =>
            error.PropertyName == "Role" &&
            error.ErrorMessage == "Role is required.");
    }
}