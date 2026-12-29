using FundRise.Core.Repository;
using FundRise.Core.Service;
using FundRise.Infra.Repository;
using FundRise.Infra.Service;
using FundRise.Infra.PayPal;

namespace FundRise.API.Extensions;

// Owner: Payments (FR-16 to FR-19, FR-25, FR-26).
// Register your repositories and services HERE, not in Program.cs.
public static class PaymentsModule
{
    public static IServiceCollection AddPaymentsModule(this IServiceCollection services)
    {
        services.AddScoped<IPledgeRepository, PledgeRepository>();

        services.AddScoped<IPledgeService, PledgeService>();
        // FR-18: Register PDF receipt service
        services.AddScoped<IPdfReceiptService, PdfReceiptService>();

        services.AddHttpClient<IPayPalService, PayPalService>();

        return services;
    }
}