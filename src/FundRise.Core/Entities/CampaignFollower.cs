namespace FundRise.Core.Entities;

// The join entity of the many-to-many relationship Campaign <-> User.
public class CampaignFollower
{
    public int CampaignId { get; set; }
    public Campaign? Campaign { get; set; }

    public int UserId { get; set; }
    public User? User { get; set; }

    public DateTime FollowedAt { get; set; }
}
