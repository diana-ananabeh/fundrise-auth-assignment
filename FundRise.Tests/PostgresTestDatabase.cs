
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Npgsql;
using Xunit;

namespace FundRise.Tests;

internal sealed class PostgresTestDatabase : IAsyncDisposable
{
    private readonly string _connectionString;
    private readonly string _databaseName;

    private PostgresTestDatabase(string connectionString, string databaseName)
    {
        _connectionString = connectionString;
        _databaseName = databaseName;
    }

    public static async Task<PostgresTestDatabase> CreateAsync()
    {
        var configuredConnectionString =
            Environment.GetEnvironmentVariable("FUNDRISE_TEST_POSTGRES");

        if (string.IsNullOrWhiteSpace(configuredConnectionString))
        {
            throw new InvalidOperationException(
                "Set FUNDRISE_TEST_POSTGRES before running PostgreSQL integration tests.");
        }

        var builder = new NpgsqlConnectionStringBuilder(configuredConnectionString);
        var databaseName = $"fundrise_test_{Guid.NewGuid():N}";
        var adminConnectionString = new NpgsqlConnectionStringBuilder(builder.ConnectionString)
        {
            Database = "postgres",
            Pooling = false
        }.ConnectionString;

        await using (var connection = new NpgsqlConnection(adminConnectionString))
        {
            await connection.OpenAsync();

            await using var command = connection.CreateCommand();
            command.CommandText = $"CREATE DATABASE \"{databaseName}\"";
            await command.ExecuteNonQueryAsync();
        }

        builder.Database = databaseName;
        builder.Pooling = false;

        var database = new PostgresTestDatabase(builder.ConnectionString, databaseName);

        try
        {
            await using var db = database.CreateContext();
            await db.Database.EnsureCreatedAsync();

            return database;
        }
        catch
        {
            await database.DisposeAsync();
            throw;
        }
    }

    public AppDbContext CreateContext(params IInterceptor[] interceptors)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseNpgsql(_connectionString)
            .AddInterceptors(interceptors)
            .Options;

        return new AppDbContext(options);
    }

    public async ValueTask DisposeAsync()
    {
        var builder = new NpgsqlConnectionStringBuilder(_connectionString)
        {
            Database = "postgres",
            Pooling = false
        };

        await using var connection = new NpgsqlConnection(builder.ConnectionString);
        await connection.OpenAsync();

        await using var command = connection.CreateCommand();
        command.CommandText =
            $"DROP DATABASE IF EXISTS \"{_databaseName}\" WITH (FORCE)";
        await command.ExecuteNonQueryAsync();
    }
}

public sealed class PostgresFactAttribute : FactAttribute
{
    public PostgresFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(
                Environment.GetEnvironmentVariable("FUNDRISE_TEST_POSTGRES")))
        {
            Skip = "Set FUNDRISE_TEST_POSTGRES to run PostgreSQL integration tests.";
        }
    }
}

public sealed class PostgresTheoryAttribute : TheoryAttribute
{
    public PostgresTheoryAttribute()
    {
        if (string.IsNullOrWhiteSpace(
                Environment.GetEnvironmentVariable("FUNDRISE_TEST_POSTGRES")))
        {
            Skip = "Set FUNDRISE_TEST_POSTGRES to run PostgreSQL integration tests.";
        }
    }
}
