using FluentValidation;
using FundRise.Core.DTOs.Auth;
using FundRise.Core.Repository;
using FundRise.Core.Service;
using FundRise.Core.Validators;
using FundRise.Infra.Repository;
using FundRise.Infra.Service;

namespace FundRise.API.Extensions;

// Owner: Identity (FR-01, FR-02, FR-05,
// FR-06, SEED-01, FR-28)

public static class IdentityModule
{
    public static IServiceCollection AddIdentityModule(
        this IServiceCollection services)
    {
        services.AddScoped<IUserRepository, UserRepository>();

        services.AddScoped<IRoleRepository, RoleRepository>();

        services.AddScoped<IAuthService, AuthService>();

        services.AddScoped<   IValidator<RegisterRequest>,  RegisterRequestValidator>();
        //login 
        services.AddScoped<  IValidator<LoginRequest>,  LoginRequestValidator>();

        return services;
    }
}