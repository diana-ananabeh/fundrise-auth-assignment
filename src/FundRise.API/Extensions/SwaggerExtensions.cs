using Microsoft.OpenApi;

namespace FundRise.API.Extensions;

public static class SwaggerExtensions
{
    // Swagger (Lecture 2) plus the green "Authorize" button for the JWT (brief section 7)
    public static IServiceCollection AddSwaggerWithJwt(this IServiceCollection services)
    {
        services.AddSwaggerGen(options =>
        {
            options.SwaggerDoc("v1", new OpenApiInfo
            {
                Title = "FundRise API",
                Version = "v1",
                Description = "FundRise solves a real problem. " +
                              "Small community projects, student initiatives and local charities need to raise money quickly," +
                              " but international crowdfunding sites are hard to use locally and give organisers little control." +
                              " FundRise is a simple local crowdfunding platform with a clear goal and deadline for every campaign."
            });

            options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
            {
                Type = SecuritySchemeType.Http,
                Scheme = "bearer",
                BearerFormat = "JWT",
                Description = "Paste only the token. Swagger adds the word Bearer for you."
            });

            options.AddSecurityRequirement(document => new OpenApiSecurityRequirement
            {
                [new OpenApiSecuritySchemeReference("Bearer", document)] = []
            });
        });

        return services;
    }
}
