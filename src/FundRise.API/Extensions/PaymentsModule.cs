namespace FundRise.API.Extensions;

// Owner: Payments (FR-16 to FR-19, FR-25, FR-26). The PayPal HttpClient is registered here too.
// Register your repositories and services HERE, not in Program.cs.
// This way five people never edit the same file at the same time.
public static class PaymentsModule
{
    public static IServiceCollection AddPaymentsModule(this IServiceCollection services)
    {
        // services.AddScoped<IExampleRepository, ExampleRepository>();
        // services.AddScoped<IExampleService, ExampleService>();
        return services;
    }
}
