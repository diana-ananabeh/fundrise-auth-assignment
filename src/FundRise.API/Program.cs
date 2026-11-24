using Microsoft.OpenApi;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;
using FluentValidation;
using FundRise.Core.DTOs.Payments;
using FundRise.Core.Repository;
using FundRise.Core.Service;
using FundRise.Core.Validators;
using FundRise.Infra.Repository;
using FundRise.Infra.Service;




var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddHttpClient<FundRise.Core.Service.IPayPalService, FundRise.Infra.PayPal.PayPalService>();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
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
});
builder.Services.AddDbContext<AppDbContext>(opt =>
    opt.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));
// Payments
builder.Services.AddScoped<IPledgeRepository, PledgeRepository>();

builder.Services.AddScoped<IPledgeService, PledgeService>();

builder.Services.AddScoped<
    IValidator<CreatePledgeRequest>,
    CreatePledgeRequestValidator>();
var app = builder.Build();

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
app.UseAuthorization();
app.MapControllers();

app.Run();
