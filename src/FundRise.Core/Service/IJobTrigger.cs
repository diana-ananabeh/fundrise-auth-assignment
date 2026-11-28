namespace FundRise.Core.Service;

/// <summary>
/// Runs one recurring job right now instead of waiting for its schedule (needed for the demo).
/// Throws NotFoundException if the id is not one of JobIds.All.
/// </summary>
public interface IJobTrigger
{
    Task TriggerAsync(string jobId, CancellationToken cancellationToken = default);
}
