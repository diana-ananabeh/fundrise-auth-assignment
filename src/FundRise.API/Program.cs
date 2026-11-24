using Microsoft.OpenApi;
using FluentValidation;
using FundRise.API.Extensions;
using FundRise.API.Middleware;
using FundRise.Core.Constants;
using FundRise.Core.Repository;
using FundRise.Core.Service;
using FundRise.Infra.Data;
using FundRise.Infra.Repository;
using FundRise.Infra.Service;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();

builder.Services.AddHttpClient<
    IPayPalService,
    FundRise.Infra.PayPal.PayPalService>();

builder.Services.AddEndpointsApiExplorer();

builder.Services.AddSwaggerGen(options =>
{
    
});

builder.Services.AddSwaggerWithJwt();

builder.Services.AddDbContext<AppDbContext>(opt =>
    opt.UseNpgsql(
        builder.Configuration.GetConnectionString("DefaultConnection")));

// Payments
builder.Services.AddScoped<IPledgeRepository, PledgeRepository>();
builder.Services.AddScoped<IPledgeService, PledgeService>();

builder.Services.AddValidatorsFromAssembly(typeof(Roles).Assembly);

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
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();