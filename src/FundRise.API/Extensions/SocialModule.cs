using FundRise.Core.Repository;
using FundRise.Core.Service;
using FundRise.Infra.Email;
using FundRise.Infra.Repository;
using FundRise.Infra.Service;

namespace FundRise.API.Extensions;

// Owner: Social and jobs (FR-13 to FR-15, FR-20, FR-23, JOB-02, JOB-03)
// Register your repositories and services HERE, not in Program.cs.
// This way five people never edit the same file at the same time.
public static class SocialModule
{
    public static IServiceCollection AddSocialModule(this IServiceCollection services)
    {
        services.AddScoped<ICampaignFollowerRepository, EfCampaignFollowerRepository>();
        services.AddScoped<IFollowService, FollowService>();
        services.AddScoped<ICampaignUpdateRepository, EfCampaignUpdateRepository>();
        services.AddScoped<ICampaignUpdateService, CampaignUpdateService>();

        services.AddScoped<INotificationRepository, EfNotificationRepository>();
        services.AddScoped<INotificationService, NotificationService>();
        services.AddScoped<INotificationQueryService, NotificationService>();

        // Email (FR-24): SmtpSettings from config/user-secrets + MailKit sender
        services.AddOptions<SmtpSettings>()
            .Configure<IConfiguration>((settings, config) =>
                config.GetSection(SmtpSettings.SectionName).Bind(settings));
        services.AddScoped<IEmailSender, MailKitEmailSender>();

        // FR-20: Campaign closing service & repository (CloseEndedCampaignsJob is registered in HangfireExtensions)
        services.AddScoped<ICampaignClosingRepository, EfCampaignClosingRepository>();
        services.AddScoped<ICampaignClosingService, CampaignClosingService>();

        // JOB-02: Ending-soon service & repository (EndingSoonJob is registered in HangfireExtensions)
        services.AddScoped<IEndingSoonRepository, EfEndingSoonRepository>();
        services.AddScoped<IEndingSoonService, EndingSoonService>();

        // BONUS-05: Admin audit log query
        services.AddScoped<IAuditLogQueryRepository, EfAuditLogQueryRepository>();
        services.AddScoped<IAuditLogQueryService, AuditLogQueryService>();

        // BONUS-08: Comment moderation
        services.AddScoped<ICommentModerationRepository, EfCommentModerationRepository>();
        services.AddScoped<ICommentModerationService, CommentModerationService>();

        return services;
    }
}
