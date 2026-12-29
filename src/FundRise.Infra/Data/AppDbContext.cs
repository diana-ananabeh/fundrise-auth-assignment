using FundRise.Core.Entities;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Infra.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Role> Roles => Set<Role>();
    public DbSet<User> Users => Set<User>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Campaign> Campaigns => Set<Campaign>();
    public DbSet<RewardTier> RewardTiers => Set<RewardTier>();
    public DbSet<Pledge> Pledges => Set<Pledge>();
    public DbSet<CampaignUpdate> CampaignUpdates => Set<CampaignUpdate>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<CampaignFollower> CampaignFollowers => Set<CampaignFollower>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<Comment> Comments => Set<Comment>();
    public DbSet<PasswordResetToken> PasswordResetTokens => Set<PasswordResetToken>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // Finds every IEntityTypeConfiguration<T> class in this project
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
    }
}
