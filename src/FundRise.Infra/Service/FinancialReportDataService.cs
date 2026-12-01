using FluentValidation;
using FundRise.Core.Constants;
using FundRise.Core.DTOs.Reports;
using FundRise.Core.Exceptions;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Core.Service;

namespace FundRise.Infra.Service;

public class FinancialReportDataService(
    IFinancialReportRepository repository,
    ICurrentUser currentUser,
    IValidator<FinancialReportRequest> validator)
    : IFinancialReportDataService
{
    public async Task<List<CampaignFinancialReportDto>> GetReportDataAsync(
        FinancialReportRequest request,
        CancellationToken cancellationToken = default)
    {
        // Ensure the user is authenticated.
        if (!currentUser.IsAuthenticated)
        {
            throw new UnauthorizedException(
                "Authentication is required.");
        }

        // Determine the campaign ownership scope.
        int? ownerId;

        if (currentUser.IsInRole(Roles.Admin))
        {
            ownerId = null;
        }
        else if (currentUser.IsInRole(Roles.CampaignOwner))
        {
            ownerId = currentUser.Id;
        }
        else
        {
            throw new ForbiddenException(
                "You are not allowed to export financial reports.");
        }

        // Validate the requested date range.
        await validator.ValidateAndThrowAsync(
            request,
            cancellationToken);

        // Convert calendar dates into UTC boundaries.
        var startDate = request.StartDate!.Value
            .ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);

        var endDateExclusive = request.EndDate!.Value
            .AddDays(1)
            .ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);

        // Retrieve only the authorized campaigns.
        return await repository.GetReportAsync(
            startDate,
            endDateExclusive,
            ownerId,
            cancellationToken);
    }
}