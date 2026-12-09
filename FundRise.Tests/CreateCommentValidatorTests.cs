using FluentValidation.TestHelper;
using FundRise.Core.DTOs.Comments;
using FundRise.Core.Validators;

namespace FundRise.Tests;

public class CreateCommentValidatorTests
{
    private readonly CreateCommentValidator _validator = new();

    [Fact]
    public void ValidComment_PassesValidation()
    {
        var request = new CreateCommentRequest(
            "Great campaign!");

        var result = _validator.TestValidate(request);

        result.ShouldNotHaveAnyValidationErrors();
    }

    [Fact]
    public void ValidReply_PassesValidation()
    {
        var request = new CreateCommentRequest(
            "I completely agree!", 1);

        var result = _validator.TestValidate(request);

        result.ShouldNotHaveAnyValidationErrors();
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("\t")]
    public void InvalidText_FailsValidation(string? text)
    {
        var request = new CreateCommentRequest(text!);

        var result = _validator.TestValidate(request);

        result.ShouldHaveValidationErrorFor(x => x.Text);
    }

    [Fact]
    public void TextWith1000Characters_PassesValidation()
    {
        var request = new CreateCommentRequest(
            new string('a', 1000));

        var result = _validator.TestValidate(request);

        result.ShouldNotHaveAnyValidationErrors();
    }

    [Fact]
    public void TextWith1001Characters_FailsValidation()
    {
        var request = new CreateCommentRequest(
            new string('a', 1001));

        var result = _validator.TestValidate(request);

        result.ShouldHaveValidationErrorFor(x => x.Text);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(-100)]
    public void InvalidParentId_FailsValidation(int parentId)
    {
        var request = new CreateCommentRequest(
            "Great campaign!", parentId);

        var result = _validator.TestValidate(request);

        result.ShouldHaveValidationErrorFor(x => x.ParentId);
    }

    [Fact]
    public void NullParentId_PassesValidation()
    {
        var request = new CreateCommentRequest(
            "Great campaign!", null);

        var result = _validator.TestValidate(request);

        result.ShouldNotHaveAnyValidationErrors();
    }

    [Fact]
    public void ArabicComment_PassesValidation()
    {
        var request = new CreateCommentRequest(
            "حملة رائعة، أتمنى لكم النجاح");

        var result = _validator.TestValidate(request);

        result.ShouldNotHaveAnyValidationErrors();
    }
}
