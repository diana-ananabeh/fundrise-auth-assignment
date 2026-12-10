namespace FundRise.Core.Entities;

public class Comment
{
    public int Id { get; set; }

    public int CampaignId { get; set; }
    public Campaign? Campaign { get; set; }

    public int UserId { get; set; }
    public User? User { get; set; }

    public int? ParentId { get; set; }
    public Comment? Parent { get; set; }

    public string Text { get; set; } = string.Empty;

    public bool IsHidden { get; set; } = false;

    public DateTime CreatedAt { get; set; }

    public List<Comment> Replies { get; set; } = [];
}
