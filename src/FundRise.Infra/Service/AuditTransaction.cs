using FundRise.Core.Service;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Infra.Service;

public class AuditTransaction(AppDbContext dbContext)
    : IAuditTransaction
{
    public async Task ExecuteAsync(Func<Task> operation)
    {
        await using var transaction =
            await dbContext.Database.BeginTransactionAsync();

        await operation();

        await transaction.CommitAsync();
    }
}
