using FundRise.Core.Constants;
using FundRise.Core.Service;
using FundRise.Infra.Jobs;
using FundRise.Infra.Service;
using Hangfire;
using Hangfire.Dashboard;
using Hangfire.PostgreSql;

namespace FundRise.API.Extensions;

// JOB-01: Hangfire storage + server, an Admin-only /hangfire dashboard, and the recurring schedule.
public static class HangfireExtensions
{
    private const string DashboardPath = "/hangfire";
    private const string TokenCookieName = "hf_token";

    // Called from PlatformModule. Registers services only.
    public static IServiceCollection AddBackgroundJobs(this IServiceCollection services)
    {
        services.AddHangfire((serviceProvider, config) =>
        {
            var connectionString = serviceProvider.GetRequiredService<IConfiguration>()
                .GetConnectionString("DefaultConnection")
                ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection is missing.");

            config
                .SetDataCompatibilityLevel(CompatibilityLevel.Version_180)
                .UseSimpleAssemblyNameTypeSerializer()
                .UseRecommendedSerializerSettings()
                // Same database as EF, but Hangfire creates its own tables in its own schema.
                .UsePostgreSqlStorage(options => options.UseNpgsqlConnection(connectionString));
        });

        // The worker that actually runs the jobs. It lives inside the API process.
        services.AddHangfireServer();

        // Hangfire builds a job class through DI, so every job class must be registered.
        services.AddScoped<CloseEndedCampaignsJob>();
        services.AddScoped<EndingSoonJob>();
        services.AddScoped<CleanupPendingPledgesJob>();
        // FR-21: the refund job and the service it calls
        services.AddScoped<RefundCampaignPledgesJob>();
        services.AddScoped<IRefundService, RefundService>();
        // FR-21: the real queue replaces the FND-05 stub
        services.AddScoped<IRefundQueue, HangfireRefundQueue>();

        services.AddScoped<IJobTrigger, HangfireJobTrigger>();
        return services;
    }

    // Program.cs: after the database migration.
    public static WebApplication RegisterRecurringJobs(this WebApplication app)
    {
        RecurringJobsRegistrar.Register(app.Services.GetRequiredService<IRecurringJobManager>());
        return app;
    }

    // Program.cs: BEFORE UseAuthentication.
    // A browser that opens /hangfire does not send "Authorization: Bearer ...", only Swagger and Angular do.
    // So the admin opens /hangfire?access_token=<jwt> ONCE. We move the token into an HttpOnly cookie
    // (only sent to /hangfire), remove it from the address bar, and copy it into the Authorization
    // header on later requests, so the normal JWT validation does the real checking.
    public static IApplicationBuilder UseHangfireTokenCookie(this IApplicationBuilder app)
    {
        return app.Use(async (context, next) =>
        {
            if (context.Request.Path.StartsWithSegments(DashboardPath))
            {
                var queryToken = context.Request.Query["access_token"].ToString();
                if (!string.IsNullOrEmpty(queryToken))
                {
                    context.Response.Cookies.Append(TokenCookieName, queryToken, new CookieOptions
                    {
                        HttpOnly = true,                      // JavaScript cannot read it
                        Secure = context.Request.IsHttps,
                        SameSite = SameSiteMode.Strict,       // not sent from other websites
                        Path = DashboardPath                  // not sent to the rest of the API
                    });
                    context.Response.Redirect(DashboardPath); // drop the token from the URL
                    return;
                }

                if (!context.Request.Headers.ContainsKey("Authorization")
                    && context.Request.Cookies.TryGetValue(TokenCookieName, out var cookieToken))
                {
                    context.Request.Headers.Authorization = $"Bearer {cookieToken}";
                }
            }

            await next();
        });
    }

    // Program.cs: AFTER UseAuthorization, so HttpContext.User is already filled in.
    public static IApplicationBuilder UseHangfireDashboardForAdmins(this IApplicationBuilder app)
    {
        app.UseHangfireDashboard(DashboardPath, new DashboardOptions
        {
            DashboardTitle = "FundRise Jobs",
            Authorization = [new AdminDashboardFilter()] // replaces the default "local requests only" rule
        });
        return app;
    }

    private sealed class AdminDashboardFilter : IDashboardAuthorizationFilter
    {
        public bool Authorize(DashboardContext context)
        {
            var user = context.GetHttpContext().User;
            return user.Identity?.IsAuthenticated == true && user.IsInRole(Roles.Admin);
        }
    }
}
