using FundRise.Core.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FundRise.Infra.Data.Configurations;

public class PledgeConfiguration : IEntityTypeConfiguration<Pledge>
{
    public void Configure(EntityTypeBuilder<Pledge> builder)
    {
        builder.HasKey(p => p.Id);

        builder.Property(p => p.Amount).HasPrecision(18, 2);
        builder.Property(p => p.Status).HasConversion<string>().HasMaxLength(20);

        builder.Property(p => p.GatewayReference).HasMaxLength(100);
        builder.Property(p => p.CaptureId).HasMaxLength(100);
        builder.Property(p => p.RefundReference).HasMaxLength(100);

        builder.Property(p => p.CreatedAt).HasDefaultValueSql("now()");

        // The same PayPal order can never be counted twice.
        // PostgreSQL allows many NULLs in a unique index, so Pending pledges without an order id are fine.
        builder.HasIndex(p => p.GatewayReference).IsUnique();

        // "all pledges of a campaign by status" and "Pending pledges older than 24 hours"
        builder.HasIndex(p => new { p.CampaignId, p.Status });
        builder.HasIndex(p => new { p.Status, p.CreatedAt });

        // Supports dashboard queries for paid pledges by payment date.
        builder.HasIndex(p => new { p.Status, p.PaidAt });

        // Money records are never deleted automatically, so no cascade here
        builder.HasOne(p => p.Campaign)
            .WithMany(c => c.Pledges)
            .HasForeignKey(p => p.CampaignId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(p => p.Backer)
            .WithMany(u => u.Pledges)
            .HasForeignKey(p => p.BackerId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(p => p.RewardTier)
            .WithMany(t => t.Pledges)
            .HasForeignKey(p => p.RewardTierId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
