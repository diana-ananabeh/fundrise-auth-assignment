using FundRise.API.Controllers;
using FundRise.Core.DTOs.AI;
using FundRise.Core.Service;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.UnitTests.AiTests;

public sealed class AiControllerTests
{
    [Fact]
    public async Task GenerateCampaignDraft_ValidRequest_ReturnsOkWithDraft()
    {
        // Arrange
        var expectedResponse = new GenerateCampaignDraftResponse(
            SuggestedTitle: "Eco Modular Backpack",
            SuggestedShortTagline: "Built from 100% recycled ocean plastic.",
            SuggestedDescription: "A weatherproof modular backpack engineered for daily commuters.",
            RecommendedGoalAmount: 12000m,
            SuggestedRewardTiers:
            [
                new SuggestedRewardTierDto("Early Bird Pack", 79m, "One backpack in charcoal.", 60)
            ]);

        var fakeService = new StubAiCampaignAssistantService(expectedResponse);
        var controller = new AiController(fakeService);
        var request = new GenerateCampaignDraftRequest("Eco modular backpack", "Design", 12000m, "Friendly");

        // Act
        var actionResult = await controller.GenerateCampaignDraft(request, CancellationToken.None);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(actionResult.Result);
        var payload = Assert.IsType<GenerateCampaignDraftResponse>(okResult.Value);
        Assert.Equal("Eco Modular Backpack", payload.SuggestedTitle);
        Assert.Same(request, fakeService.ReceivedRequest);
    }

    private sealed class StubAiCampaignAssistantService(
        GenerateCampaignDraftResponse responseToReturn) : IAiCampaignAssistantService
    {
        public GenerateCampaignDraftRequest? ReceivedRequest { get; private set; }

        public Task<GenerateCampaignDraftResponse> GenerateDraftAsync(
            GenerateCampaignDraftRequest request,
            CancellationToken cancellationToken = default)
        {
            ReceivedRequest = request;
            return Task.FromResult(responseToReturn);
        }
    }
}
