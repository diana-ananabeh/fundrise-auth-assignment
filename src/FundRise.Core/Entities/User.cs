namespace FundRise.Core.Entities;

public class User
{
    public int Id { get; set; }

    public int RoleId { get; set; }
    public Role? Role { get; set; }

    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PhoneNumber { get; set; } = string.Empty;

    // BCrypt hash, never the real password
    public string PasswordHash { get; set; } = string.Empty;

    public string? PhotoUrl { get; set; }
    public bool IsActive { get; set; } = true;

    // FR-01: the Campaign Owner role is granted at once and the date is recorded
    public DateTime? OwnerRoleGrantedAt { get; set; }

    public DateTime CreatedAt { get; set; }

    public List<Campaign> OwnedCampaigns { get; set; } = [];
    public List<Pledge> Pledges { get; set; } = [];
    public List<Notification> Notifications { get; set; } = [];
    public List<CampaignFollower> Following { get; set; } = [];
    public List<Comment> Comments { get; set; } = [];
}
