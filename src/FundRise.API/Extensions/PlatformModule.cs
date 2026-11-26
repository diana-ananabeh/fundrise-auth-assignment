using FundRise.Core.Service;
using FundRise.Infra.Stubs;

namespace FundRise.API.Extensions;

// Owner: Leader (Hangfire, refunds: JOB-01, FR-21, FR-22)
// Register your repositories and services HERE, not in Program.cs.
// This way five people never edit the same file at the same time.
public static class PlatformModule
{
    public static IServiceCollection AddPlatformModule(this IServiceCollection services)
    {
        // FND-05 stubs. When the real version is ready, change ONLY the class name on the right:
        //   INotificationService -> NotificationService   (Diana, FR-23 / FR-24)
        //   IEmailSender         -> MailKitEmailSender    (Diana, FR-24)
        //   IRefundQueue         -> RefundQueue           (Omar, FR-21 / JOB-01)
        services.AddScoped<INotificationService, StubNotificationService>();
        services.AddScoped<IEmailSender, StubEmailSender>();
        services.AddScoped<IRefundQueue, StubRefundQueue>();

        // services.AddScoped<IExampleRepository, ExampleRepository>();
        // services.AddScoped<IExampleService, ExampleService>();
        services.AddBackgroundJobs();
        return services;
    }
}
