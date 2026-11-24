namespace FundRise.API.Extensions;

// Owner: Social and jobs (FR-13 to FR-15, FR-20, FR-23, FR-24, JOB-02, JOB-03)
// Register your repositories and services HERE, not in Program.cs.
// This way five people never edit the same file at the same time.
public static class SocialModule
{
    public static IServiceCollection AddSocialModule(this IServiceCollection services)
    {
        // services.AddScoped<IExampleRepository, ExampleRepository>();
        // services.AddScoped<IExampleService, ExampleService>();
        return services;
    }
}
