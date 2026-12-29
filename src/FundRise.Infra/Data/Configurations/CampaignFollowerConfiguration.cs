using FundRise.Core.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FundRise.Infra.Data.Configurations;

public class CampaignFollowerConfiguration : IEntityTypeConfiguration<CampaignFollower>
{
    public void Configure(EntityTypeBuilder<CampaignFollower> builder)
    {
        // The brief names this table CampaignFollower (singular)
        builder.ToTable("CampaignFollower");

        // The pair (campaign, user) is the key, so a user can follow a campaign only once
        builder.HasKey(f => new { f.CampaignId, f.UserId });

        builder.Property(f => f.FollowedAt).HasDefaultValueSql("now()");

        // "Campaigns I follow" searches by user
        builder.HasIndex(f => f.UserId);

        builder.HasOne(f => f.Campaign)
            .WithMany(c => c.Followers)
            .HasForeignKey(f => f.CampaignId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(f => f.User)
            .WithMany(u => u.Following)
            .HasForeignKey(f => f.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
