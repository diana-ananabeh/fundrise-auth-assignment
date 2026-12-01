namespace FundRise.Core.Service;

public interface IEndingSoonService
{
    Task ExecuteAsync(CancellationToken ct = default);
}
