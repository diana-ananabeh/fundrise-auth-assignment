using FundRise.Core.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FundRise.Infra.Data.Configurations;

public class CampaignUpdateConfiguration : IEntityTypeConfiguration<CampaignUpdate>
{
    public void Configure(EntityTypeBuilder<CampaignUpdate> builder)
    {
        builder.HasKey(u => u.Id);

        builder.Property(u => u.Title).IsRequired().HasMaxLength(200);
        builder.Property(u => u.Text).IsRequired();
        builder.Property(u => u.ImageUrl).HasMaxLength(500);
        builder.Property(u => u.CreatedAt).HasDefaultValueSql("now()");

        builder.HasOne(u => u.Campaign)
            .WithMany(c => c.Updates)
            .HasForeignKey(u => u.CampaignId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
