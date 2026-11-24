using Microsoft.OpenApi;
using FluentValidation;
using FundRise.API.Extensions;
using FundRise.API.Middleware;
using FundRise.Core.Constants;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddHttpClient<FundRise.Core.Service.IPayPalService, FundRise.Infra.PayPal.PayPalService>();
builder.Services.AddEndpointsApiExplorer();

builder.Services.AddSwaggerGen(options =>
{
    
});
builder.Services.AddSwaggerWithJwt();

builder.Services.AddDbContext<AppDbContext>(opt =>
    opt.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

builder.Services.AddValidatorsFromAssembly(typeof(Roles).Assembly);   // finds every validator in Core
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
        options.SwaggerEndpoint("/swagger/v1/swagger.json", "FundRise API v1");
        options.RoutePrefix = string.Empty;
    });
}

app.UseHttpsRedirection();
app.UseStaticFiles();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();
