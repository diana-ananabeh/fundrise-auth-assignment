
using FluentValidation;
using FundRise.API.Extensions;
using FundRise.API.Middleware;
using FundRise.Core.Constants;
using FundRise.Infra.Data;
using FundRise.Infra.Data.Seed;
using Microsoft.EntityFrameworkCore;
using QuestPDF.Infrastructure;
using System.Text.Json.Serialization;

Directory.CreateDirectory(
    Path.Combine(Directory.GetCurrentDirectory(), "wwwroot"));

var builder = WebApplication.CreateBuilder(args);
// FR-18: Configure QuestPDF license
QuestPDF.Settings.License = LicenseType.Community;

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.Converters.Add(
            new JsonStringEnumConverter());
    });

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerWithJwt();

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection"))
        .UseSeeding((context, _) =>
        {
            AppDbSeeder.SeedAsync((AppDbContext)context).GetAwaiter().GetResult();
        })
        .UseAsyncSeeding(async (context, _, cancellationToken) =>
        {
            await AppDbSeeder.SeedAsync((AppDbContext)context, cancellationToken);
        }));

builder.Services.AddValidatorsFromAssembly(typeof(Roles).Assembly); // finds every validator in Core
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddProblemDetails();

builder.Services.AddJwtAuthentication(builder.Configuration);

builder.Services.AddIdentityModule();
builder.Services.AddCampaignsModule();
builder.Services.AddPaymentsModule();
 builder.Services.AddSocialModule();
 builder.Services.AddPlatformModule();
var app = builder.Build();

app.UseExceptionHandler();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await db.Database.MigrateAsync();
}

app.RegisterRecurringJobs();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();

    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint(
            "/swagger/v1/swagger.json", "FundRise API v1");

        options.RoutePrefix = string.Empty;
    });
}

app.UseHttpsRedirection();
app.UseStaticFiles();
app.UseHangfireTokenCookie();
app.UseAuthentication();
app.UseAuthorization();
app.UseHangfireDashboardForAdmins();
app.MapControllers();

app.Run();
