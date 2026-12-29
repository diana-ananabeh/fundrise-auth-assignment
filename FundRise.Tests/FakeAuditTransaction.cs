using FundRise.Core.Service;

namespace FundRise.Tests;

internal class FakeAuditTransaction : IAuditTransaction
{
    public Task ExecuteAsync(Func<Task> operation)
    {
        return operation();
    }
}
