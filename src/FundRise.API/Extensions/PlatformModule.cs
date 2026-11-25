namespace FundRise.API.Extensions;

// Owner: Leader (Hangfire, refunds: JOB-01, FR-21, FR-22)
// Register your repositories and services HERE, not in Program.cs.
// This way five people never edit the same file at the same time.
public static class PlatformModule
{
    public static IServiceCollection AddPlatformModule(this IServiceCollection services)
    {
        // services.AddScoped<IExampleRepository, ExampleRepository>();
        // services.AddScoped<IExampleService, ExampleService>();
        services.AddBackgroundJobs();
        return services;
    }
}
