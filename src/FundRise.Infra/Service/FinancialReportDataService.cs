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
    public async Task<FinancialReportData> GetReportDataAsync(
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

        // Extract the validated calendar dates.
        var validatedStartDate = request.StartDate!.Value;
        var validatedEndDate = request.EndDate!.Value;

        // Convert calendar dates into UTC boundaries.
        var startDate = validatedStartDate
            .ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);

        var endDateExclusive = validatedEndDate
            .AddDays(1)
            .ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);

        // Retrieve the financial report data.
        var campaigns = await repository.GetReportAsync(
            startDate,
            endDateExclusive,
            ownerId,
            cancellationToken);

        // Return the validated dates together with the campaigns.
        return new FinancialReportData(
            validatedStartDate,
            validatedEndDate,
            campaigns);
    }
}