
using FundRise.Core.Repository;
using FundRise.Core.Service;
using FundRise.Infra.Repository;
using FundRise.Infra.Service;

namespace FundRise.API.Extensions;

// Owner: Campaigns (FR-07 to FR-12, FR-27)
// Register your repositories and services HERE, not in Program.cs.
// This way five people never edit the same file at the same time.
public static class CampaignsModule
{
    public static IServiceCollection AddCampaignsModule(this IServiceCollection services)
    {
        // Category Management (FR-07)
        services.AddScoped<ICategoryRepository, CategoryRepository>();
        services.AddScoped<ICategoryService, CategoryService>();

        return services;
    }
}
