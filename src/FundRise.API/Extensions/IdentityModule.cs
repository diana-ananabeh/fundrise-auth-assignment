namespace FundRise.API.Extensions;

// Owner: Identity (FR-01, FR-02, FR-05, FR-06, SEED-01, FR-28)
// Register your repositories and services HERE, not in Program.cs.
// This way five people never edit the same file at the same time.
public static class IdentityModule
{
    public static IServiceCollection AddIdentityModule(this IServiceCollection services)
    {
        // services.AddScoped<IExampleRepository, ExampleRepository>();
        // services.AddScoped<IExampleService, ExampleService>();
        return services;
    }
}
