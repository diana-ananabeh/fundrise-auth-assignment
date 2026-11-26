using FundRise.Core.Constants;
using FundRise.Core.Exceptions;
using FundRise.Core.Service;
using Hangfire;

namespace FundRise.Infra.Jobs;

public class HangfireJobTrigger(IRecurringJobManager recurringJobs) : IJobTrigger
{
    public Task TriggerAsync(string jobId, CancellationToken cancellationToken = default)
    {
        // Only our own job ids are allowed: the client cannot trigger anything else.
        if (!JobIds.All.Contains(jobId))
            throw new NotFoundException(
                $"Unknown job '{jobId}'. Valid ids: {string.Join(", ", JobIds.All)}.");

        // Hangfire only QUEUES the job; a Hangfire server thread runs it a moment later.
        recurringJobs.Trigger(jobId);
        return Task.CompletedTask;
    }
}
