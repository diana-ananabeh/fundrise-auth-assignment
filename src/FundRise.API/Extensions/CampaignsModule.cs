using FundRise.Core.Repository;
using FundRise.Core.Service;
using FundRise.Core.Storage;
using FundRise.Infra.Repository;
using FundRise.Infra.Service;
using FundRise.Infra.Storage;

namespace FundRise.API.Extensions;

// Owner: Campaigns (FR-07 to FR-12, FR-27)
public static class CampaignsModule
{
    public static IServiceCollection AddCampaignsModule(this IServiceCollection services)
    {
        // Category Management (FR-07)
        services.AddScoped<ICategoryRepository, CategoryRepository>();
        services.AddScoped<ICategoryService, CategoryService>();

        // Campaign Management (FR-08, FR-10)
        services.AddScoped<ICampaignRepository, CampaignRepository>();
        services.AddScoped<ICampaignService, CampaignService>();

        // Campaign Image Storage (cover upload)
        services.AddScoped<IImageService, LocalImageService>();

        // Reward Tiers (FR-09)
        services.AddScoped<IRewardTierRepository, RewardTierRepository>();
        services.AddScoped<IRewardTierService, RewardTierService>();

        // Owner Dashboard (FR-27)
        services.AddScoped<IOwnerDashboardRepository, OwnerDashboardRepository>();
        services.AddScoped<IOwnerDashboardService, OwnerDashboardService>();

        // Owner Dashboard (FR-27)
        services.AddScoped<IOwnerDashboardRepository, OwnerDashboardRepository>();
        services.AddScoped<IOwnerDashboardService, OwnerDashboardService>();

        // Campaign Comments (BONUS-06)
        services.AddScoped<ICommentRepository, EfCommentRepository>();
        services.AddScoped<ICommentService, CommentService>();

        return services;

        return services;
    }
}
