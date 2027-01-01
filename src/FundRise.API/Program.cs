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

// Controllers + JSON Enum Serialization
builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.Converters.Add(
            new JsonStringEnumConverter());
    });

// Swagger + JWT
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerWithJwt();

// CORS — named policy for Angular (INT-01)
builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
    {
        var origins = builder.Configuration
            .GetSection("Cors:AllowedOrigins")
            .Get<string[]>()
            ?? ["http://localhost:4200"];

        policy
            .WithOrigins(origins)
            .AllowAnyHeader()
            .AllowAnyMethod()
            .WithExposedHeaders("Content-Disposition");
    });
});

// Database Configuration
var seedDemoData =
    builder.Environment.IsDevelopment() &&
    builder.Configuration.GetValue<bool>("SeedDemoData");

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(
        builder.Configuration.GetConnectionString("DefaultConnection"))
    .UseSeeding((context, _) =>
    {
        var db = (AppDbContext)context;

        AppDbSeeder.SeedAsync(db)
            .GetAwaiter().GetResult();

        if (seedDemoData)
        {
            DemoDataSeeder.SeedAsync(db)
                .GetAwaiter().GetResult();
        }
    })
    .UseAsyncSeeding(async (context, _, cancellationToken) =>
    {
        var db = (AppDbContext)context;

        await AppDbSeeder.SeedAsync(
            db, cancellationToken);

        if (seedDemoData)
        {
            await DemoDataSeeder.SeedAsync(
                db, cancellationToken);
        }
    }));

// FluentValidation
builder.Services.AddValidatorsFromAssembly(
    typeof(Roles).Assembly);

// Global Exception Handling
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddProblemDetails();

// JWT Authentication
builder.Services.AddJwtAuthentication(builder.Configuration);

// Application Modules
builder.Services.AddIdentityModule();
builder.Services.AddCampaignsModule();
builder.Services.AddPaymentsModule();
builder.Services.AddAiModule();
builder.Services.AddSocialModule();
builder.Services.AddPlatformModule();


// Build Application
var app = builder.Build();

// Global Exception Handler
app.UseExceptionHandler();

// Database Migration
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await db.Database.MigrateAsync();
}

// Register Recurring Jobs
app.RegisterRecurringJobs();

// Swagger Configuration
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();

    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint(
            "/swagger/v1/swagger.json",
            "FundRise API v1");

        options.RoutePrefix = string.Empty;
    });
}

// Middleware Pipeline
// INT-01: CORS must run before HTTPS redirection so OPTIONS preflight is not redirected
app.UseCors("Frontend");

if (!app.Environment.IsDevelopment())
{
    app.UseHttpsRedirection();
}

app.UseStaticFiles();

app.UseHangfireTokenCookie();

app.UseAuthentication();

app.UseAuthorization();

app.UseHangfireDashboardForAdmins();

// Map Controllers
app.MapControllers();

app.Run();