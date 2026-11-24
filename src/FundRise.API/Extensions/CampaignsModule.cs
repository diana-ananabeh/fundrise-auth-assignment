namespace FundRise.API.Extensions;

// Owner: Campaigns (FR-07 to FR-12, FR-27)
// Register your repositories and services HERE, not in Program.cs.
// This way five people never edit the same file at the same time.
public static class CampaignsModule
{
    public static IServiceCollection AddCampaignsModule(this IServiceCollection services)
    {
        // services.AddScoped<IExampleRepository, ExampleRepository>();
        // services.AddScoped<IExampleService, ExampleService>();
        return services;
    }
}
