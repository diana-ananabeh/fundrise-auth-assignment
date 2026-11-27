
using FundRise.Core.Repository;
using FundRise.Core.Service;
using FundRise.Infra.Repository;
using FundRise.Infra.Service;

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

        // Reward Tiers (FR-09)
        services.AddScoped<IRewardTierRepository, RewardTierRepository>();
        services.AddScoped<IRewardTierService, RewardTierService>();

        return services;
    }
}
