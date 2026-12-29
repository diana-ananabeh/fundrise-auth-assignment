using System.Security.Claims;
using System.Text;
using FundRise.API.Services;
using FundRise.Core.Constants;
using FundRise.Core.Security;
using FundRise.Infra.Data;
using FundRise.Infra.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;


namespace FundRise.API.Extensions;

public static class AuthExtensions
{
    // JWT settings, token validation, role policies, hasher, token service and CurrentUser: all in one place.
    public static IServiceCollection AddJwtAuthentication(
        this IServiceCollection services, IConfiguration configuration)
    {
        var section = configuration.GetSection("Jwt");
        services.Configure<JwtSettings>(section);

        var jwt = section.Get<JwtSettings>()
            ?? throw new InvalidOperationException("The 'Jwt' section is missing from appsettings.json.");

        // Fail at startup with a clear message instead of a confusing error later
        if (string.IsNullOrWhiteSpace(jwt.Key) || jwt.Key.Length < 32)
            throw new InvalidOperationException(
                "Jwt:Key is missing or shorter than 32 characters. Set it with: " +
                "dotnet user-secrets set \"Jwt:Key\" \"<32+ random characters>\" --project src/FundRise.API");

        services
            .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidateAudience = true,
                    ValidateLifetime = true,
                    ValidateIssuerSigningKey = true,
                    ValidIssuer = jwt.Issuer,
                    ValidAudience = jwt.Audience,
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Key)),
                    ClockSkew = TimeSpan.FromMinutes(1) // the default is 5 minutes!
                };

                // By default a missing or bad token gives an EMPTY 401, and a wrong role an EMPTY 403.
                // These events give the same clean ProblemDetails shape as every other error.
                options.Events = new JwtBearerEvents
                {
                    OnTokenValidated = async context =>
                    {
                        var sub = context.Principal?.FindFirstValue("sub")
                            ?? context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);

                        if (!int.TryParse(sub, out var userId))
                        {
                            context.Fail("Invalid token subject.");
                            return;
                        }

                        var db = context.HttpContext.RequestServices
                            .GetRequiredService<AppDbContext>();

                        var user = await db.Users
                            .AsNoTracking()
                            .Include(u => u.Role)
                            .FirstOrDefaultAsync(
                                u => u.Id == userId,
                                context.HttpContext.RequestAborted);

                        if (user is null || !user.IsActive)
                        {
                            context.Fail("This account is inactive.");
                            return;
                        }

                        var tokenRole = context.Principal?.FindFirstValue("role")
                            ?? context.Principal?.FindFirstValue(ClaimTypes.Role);

                        if (!string.IsNullOrEmpty(tokenRole) &&
                            !string.Equals(user.Role?.Name, tokenRole, StringComparison.Ordinal))
                        {
                            context.Fail("User role has changed. Please log in again.");
                        }
                    },
                    OnChallenge = async context =>
                    {
                        context.HandleResponse(); // stop the default empty response
                        context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                        await context.Response.WriteAsJsonAsync(new ProblemDetails
                        {
                            Status = 401,
                            Title = "Unauthorized",
                            Detail = "You must log in with a valid token to use this endpoint."
                        });
                    },
                    OnForbidden = async context =>
                    {
                        context.Response.StatusCode = StatusCodes.Status403Forbidden;
                        await context.Response.WriteAsJsonAsync(new ProblemDetails
                        {
                            Status = 403,
                            Title = "Forbidden",
                            Detail = "Your role is not allowed to use this endpoint."
                        });
                    }
                };
            });

        // The permission matrix of brief section 2, as policies
        services.AddAuthorizationBuilder()
            .AddPolicy(Policies.AdminOnly, p => p.RequireRole(Roles.Admin))
            .AddPolicy(Policies.OwnerOnly, p => p.RequireRole(Roles.CampaignOwner))
            .AddPolicy(Policies.CanBack, p => p.RequireRole(Roles.Backer, Roles.CampaignOwner))
            .AddPolicy(Policies.OwnerOrAdmin, p => p.RequireRole(Roles.CampaignOwner, Roles.Admin));

        // Stateless helpers: one shared instance is safe (Lecture 8)
        services.AddSingleton<IPasswordHasher, BcryptPasswordHasher>();
        services.AddSingleton<ITokenService, JwtTokenService>();

        // "Who is calling?"
        services.AddHttpContextAccessor();
        services.AddScoped<ICurrentUser, CurrentUser>();

        return services;
    }
}
