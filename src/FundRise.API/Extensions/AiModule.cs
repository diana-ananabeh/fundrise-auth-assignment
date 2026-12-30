using FundRise.Core.Service;
using FundRise.Infra.AI;
using Microsoft.Extensions.Options;

namespace FundRise.API.Extensions;

public static class AiModule
{
    public static IServiceCollection AddAiModule(this IServiceCollection services)
    {
        services.AddOptions<AiSettings>()
            .BindConfiguration(AiSettings.SectionName);

        services.AddHttpClient<IAiCampaignAssistantService, GeminiCampaignAssistantService>(
            (serviceProvider, client) =>
            {
                var settings = serviceProvider
                    .GetRequiredService<IOptions<AiSettings>>()
                    .Value;

                var timeoutSeconds = settings.TimeoutSeconds > 0
                    ? settings.TimeoutSeconds
                    : 25;

                client.Timeout = TimeSpan.FromSeconds(timeoutSeconds);
            });

        return services;
    }
}
