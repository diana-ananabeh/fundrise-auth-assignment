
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

        // Campaign Management (FR-08)
        services.AddScoped<ICampaignRepository, CampaignRepository>();
        services.AddScoped<ICampaignService, CampaignService>();

        // Campaign Image Storage
        services.AddScoped<IImageService, LocalImageService>();

        // Reward Tiers (FR-09)
        services.AddScoped<IRewardTierRepository, RewardTierRepository>();
        services.AddScoped<IRewardTierService, RewardTierService>();

        // Campaign Image Upload
        services.AddScoped<IImageService, LocalImageService>();

        return services;
    }
}
