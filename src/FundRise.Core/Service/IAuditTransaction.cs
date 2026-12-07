namespace FundRise.Core.Service;

public interface IAuditTransaction
{
    Task ExecuteAsync(Func<Task> operation);
}
