using FundRise.Core.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FundRise.Infra.Data.Configurations;

public class CampaignConfiguration : IEntityTypeConfiguration<Campaign>
{
    public void Configure(EntityTypeBuilder<Campaign> builder)
    {
        builder.HasKey(c => c.Id);

        builder.Property(c => c.Title).IsRequired().HasMaxLength(200);
        builder.Property(c => c.Summary).IsRequired().HasMaxLength(500);
        builder.Property(c => c.Story).IsRequired();
        builder.Property(c => c.CoverImageUrl).HasMaxLength(500);
        builder.Property(c => c.DecisionReason).HasMaxLength(1000);

        // Money: decimal(18,2), never float or double
        builder.Property(c => c.Goal).HasPrecision(18, 2);
        builder.Property(c => c.RaisedAmount).HasPrecision(18, 2);

        // Stored as text ("Live", "Failed") so pgAdmin and the ERD are readable.
        // IsConcurrencyToken: EF adds "AND Status = <the status we loaded>" to every UPDATE.
        // If another request changed the status in between, no row matches and EF throws
        // DbUpdateConcurrencyException (the repository turns it into 409).
        // It is only a rule inside EF: no new column, no database change.
        builder.Property(c => c.Status)
            .HasConversion<string>()
            .HasMaxLength(20)
            .IsConcurrencyToken();

        builder.Property(c => c.CreatedAt).HasDefaultValueSql("now()");

        // The Hangfire jobs and the public list filter by status and end date
        builder.HasIndex(c => c.Status);
        builder.HasIndex(c => new { c.Status, c.EndDate });

        builder.HasOne(c => c.Owner)
            .WithMany(u => u.OwnedCampaigns)
            .HasForeignKey(c => c.OwnerId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(c => c.Category)
            .WithMany(cat => cat.Campaigns)
            .HasForeignKey(c => c.CategoryId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
