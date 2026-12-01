using FundRise.Core.Repository;
using FundRise.Core.Service;
using FundRise.Infra.Jobs;
using FundRise.Infra.Repository;
using FundRise.Infra.Service;

namespace FundRise.API.Extensions;

public static class PlatformModule
{
    public static IServiceCollection AddPlatformModule(this IServiceCollection services)
    {
        // INotificationService and IEmailSender are registered in SocialModule
        // (real NotificationService + MailKitEmailSender). Do not register them here:
        // this module runs last and would replace them.
        services.AddBackgroundJobs();

        // FR-25: Admin Dashboard KPIs
        services.AddScoped<IAdminDashboardRepository, AdminDashboardRepository>();
        services.AddSingleton<TimeProvider>(TimeProvider.System);
        services.AddScoped<IAdminDashboardService, AdminDashboardService>();

        return services;
    }
}
