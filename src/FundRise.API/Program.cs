using Microsoft.OpenApi;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;
using FundRise.Infra.Data.Seed;


var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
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

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await db.Database.MigrateAsync();
}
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
