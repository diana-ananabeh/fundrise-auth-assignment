using FluentValidation.TestHelper;
using FundRise.Core.DTOs.Comments;
using FundRise.Core.Validators;

namespace FundRise.Tests;

public class CreateReplyValidatorTests
{
    private readonly CreateReplyValidator _validator = new();

    [Fact]
    public void ValidReply_PassesValidation()
    {
        var request = new CreateReplyRequest(
            "Thank you for your support!");

        var result = _validator.TestValidate(request);

        result.ShouldNotHaveAnyValidationErrors();
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("\t")]
    [InlineData("\r\n")]
    public void InvalidText_FailsValidation(string? text)
    {
        var request = new CreateReplyRequest(text!);

        var result = _validator.TestValidate(request);

        result.ShouldHaveValidationErrorFor(x => x.Text)
            .WithErrorMessage("Reply text is required.");
    }

    [Fact]
    public void TextWithOneCharacter_PassesValidation()
    {
        var request = new CreateReplyRequest("A");

        var result = _validator.TestValidate(request);

        result.ShouldNotHaveAnyValidationErrors();
    }

    [Fact]
    public void TextWith1000Characters_PassesValidation()
    {
        var request = new CreateReplyRequest(
            new string('a', 1000));

        var result = _validator.TestValidate(request);

        result.ShouldNotHaveAnyValidationErrors();
    }

    [Fact]
    public void TextWith1001Characters_FailsValidation()
    {
        var request = new CreateReplyRequest(
            new string('a', 1001));

        var result = _validator.TestValidate(request);

        result.ShouldHaveValidationErrorFor(x => x.Text)
            .WithErrorMessage(
                "Reply text must not exceed 1000 characters.");
    }

    [Fact]
    public void ArabicReply_PassesValidation()
    {
        var request = new CreateReplyRequest(
            "شكراً لكم على دعم الحملة.");

        var result = _validator.TestValidate(request);

        result.ShouldNotHaveAnyValidationErrors();
    }

    [Fact]
    public void TextWithSurroundingSpaces_PassesValidation()
    {
        var request = new CreateReplyRequest(
            "   Thank you!   ");

        var result = _validator.TestValidate(request);

        result.ShouldNotHaveAnyValidationErrors();
    }
}
