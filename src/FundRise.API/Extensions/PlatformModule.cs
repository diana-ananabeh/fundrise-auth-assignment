using FundRise.Infra.Jobs;

namespace FundRise.API.Extensions;

public static class PlatformModule
{
    public static IServiceCollection AddPlatformModule(this IServiceCollection services)
    {
        // INotificationService and IEmailSender are registered in SocialModule
        // (real NotificationService + MailKitEmailSender). Do not register them here:
        // this module runs last and would replace them.
        services.AddBackgroundJobs();
        return services;
    }
}
