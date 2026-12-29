using FundRise.Core.Enums;

namespace FundRise.Core.Entities;

public class Campaign
{
    public int Id { get; set; }

    public int OwnerId { get; set; }
    public User? Owner { get; set; }

    public int CategoryId { get; set; }
    public Category? Category { get; set; }

    public string Title { get; set; } = string.Empty;
    public string Summary { get; set; } = string.Empty;
    public string Story { get; set; } = string.Empty;

    public decimal Goal { get; set; }
    public decimal RaisedAmount { get; set; }
    public int BackersCount { get; set; }

    public string? CoverImageUrl { get; set; }

    // New campaigns start as Draft. Only the service layer changes this (brief section 5.1).
    public CampaignStatus Status { get; set; } = CampaignStatus.Draft;

    public int DurationDays { get; set; }

    public DateTime CreatedAt { get; set; }
    public DateTime? SubmittedAt { get; set; }
    public DateTime? LaunchedAt { get; set; }
    public DateTime? EndDate { get; set; }
    public DateTime? ClosedAt { get; set; }

    // The admin's reason when a campaign is rejected or cancelled
    public string? DecisionReason { get; set; }

    public List<RewardTier> RewardTiers { get; set; } = [];
    public List<Pledge> Pledges { get; set; } = [];
    public List<CampaignUpdate> Updates { get; set; } = [];
    public List<CampaignFollower> Followers { get; set; } = [];
    public List<Comment> Comments { get; set; } = [];
}
