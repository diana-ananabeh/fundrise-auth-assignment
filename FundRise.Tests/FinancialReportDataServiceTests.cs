using FluentValidation;
using FundRise.Core.Constants;
using FundRise.Core.DTOs.Reports;
using FundRise.Core.Enums;
using FundRise.Core.Exceptions;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Core.Validators;
using FundRise.Infra.Service;
using Xunit;

namespace FundRise.Tests;

public class FinancialReportDataServiceTests
{
    private readonly FakeRepository _repository = new();
    private readonly FakeCurrentUser _currentUser = new();
    private readonly FinancialReportDataService _service;

    public FinancialReportDataServiceTests()
    {
        _service = new FinancialReportDataService(
            _repository,
            _currentUser,
            new FinancialReportRequestValidator());
    }

    private static FinancialReportRequest ValidRequest()
    {
        return new FinancialReportRequest
        {
            StartDate = new DateOnly(2026, 5, 1),
            EndDate = new DateOnly(2026, 11, 30)
        };
    }

    [Fact]
    public async Task GetReportDataAsync_Admin_HasNoOwnerRestriction()
    {
        _currentUser.Role = Roles.Admin;

        await _service.GetReportDataAsync(ValidRequest());

        Assert.Null(_repository.OwnerId);
        Assert.Equal(1, _repository.CallCount);
    }

    [Fact]
    public async Task GetReportDataAsync_Owner_UsesCurrentUserId()
    {
        _currentUser.Role = Roles.CampaignOwner;
        _currentUser.Id = 2;

        await _service.GetReportDataAsync(ValidRequest());

        Assert.Equal(2, _repository.OwnerId);
        Assert.Equal(1, _repository.CallCount);
    }

    [Fact]
    public async Task GetReportDataAsync_Backer_ThrowsForbidden()
    {
        _currentUser.Role = Roles.Backer;

        await Assert.ThrowsAsync<ForbiddenException>(
            () => _service.GetReportDataAsync(ValidRequest()));

        Assert.Equal(0, _repository.CallCount);
    }

    [Fact]
    public async Task GetReportDataAsync_Unauthenticated_ThrowsUnauthorized()
    {
        _currentUser.IsAuthenticated = false;

        await Assert.ThrowsAsync<UnauthorizedException>(
            () => _service.GetReportDataAsync(ValidRequest()));

        Assert.Equal(0, _repository.CallCount);
    }

    [Fact]
    public async Task GetReportDataAsync_InvalidDateRange_ThrowsValidationException()
    {
        var request = new FinancialReportRequest
        {
            StartDate = new DateOnly(2026, 11, 30),
            EndDate = new DateOnly(2026, 5, 1)
        };

        await Assert.ThrowsAsync<ValidationException>(
            () => _service.GetReportDataAsync(request));

        Assert.Equal(0, _repository.CallCount);
    }

    [Fact]
    public async Task GetReportDataAsync_UsesUtcDateBoundaries()
    {
        await _service.GetReportDataAsync(ValidRequest());

        Assert.Equal(
            new DateTime(2026, 5, 1, 0, 0, 0, DateTimeKind.Utc),
            _repository.StartDate);

        Assert.Equal(
            new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc),
            _repository.EndDateExclusive);

        Assert.Equal(
            DateTimeKind.Utc,
            _repository.StartDate.Kind);

        Assert.Equal(
            DateTimeKind.Utc,
            _repository.EndDateExclusive.Kind);
    }

    [Fact]
    public async Task GetReportDataAsync_SameDate_IncludesEntireDay()
    {
        var request = new FinancialReportRequest
        {
            StartDate = new DateOnly(2026, 10, 24),
            EndDate = new DateOnly(2026, 10, 24)
        };

        await _service.GetReportDataAsync(request);

        Assert.Equal(
            new DateTime(2026, 10, 24, 0, 0, 0, DateTimeKind.Utc),
            _repository.StartDate);

        Assert.Equal(
            new DateTime(2026, 10, 25, 0, 0, 0, DateTimeKind.Utc),
            _repository.EndDateExclusive);
    }

    [Fact]
    public async Task GetReportDataAsync_NoCampaigns_ReturnsEmptyList()
    {
        var request = ValidRequest();

        var result = await _service.GetReportDataAsync(request);

        Assert.Empty(result.Campaigns);

        Assert.Equal(request.StartDate!.Value, result.StartDate);
        Assert.Equal(request.EndDate!.Value, result.EndDate);

        Assert.Equal(1, _repository.CallCount);
    }

        [Fact]
    public async Task GetReportDataAsync_ReturnsCampaignFinancialData()
    {
        var campaign = new CampaignFinancialReportDto(
            7,
            "Test Campaign",
            1500m,
            3425m,
            25,
            100m,
            CampaignStatus.Successful,
            new DateTime(2026, 7, 29, 0, 0, 0, DateTimeKind.Utc));

        _repository.Campaigns.Add(campaign);

        var result = await _service.GetReportDataAsync(
            ValidRequest());

        var item = Assert.Single(result.Campaigns);

        Assert.Equal(7, item.CampaignId);
        Assert.Equal("Test Campaign", item.CampaignTitle);
        Assert.Equal(1500m, item.Goal);
        Assert.Equal(3425m, item.RaisedAmount);
        Assert.Equal(25, item.PledgeCount);
        Assert.Equal(100m, item.RefundedAmount);
        Assert.Equal(3325m, item.NetAmount);
        Assert.Equal(CampaignStatus.Successful, item.Status);
        Assert.Equal(campaign.ClosedAt, item.ClosedAt);
    }

    private sealed class FakeRepository
        : IFinancialReportRepository
    {
        public int? OwnerId { get; private set; }

        public DateTime StartDate { get; private set; }

        public DateTime EndDateExclusive { get; private set; }

        public int CallCount { get; private set; }

        public List<CampaignFinancialReportDto> Campaigns { get; }
            = new();

        public Task<List<CampaignFinancialReportDto>> GetReportAsync(
            DateTime startDate,
            DateTime endDateExclusive,
            int? ownerId,
            CancellationToken cancellationToken = default)
        {
            StartDate = startDate;
            EndDateExclusive = endDateExclusive;
            OwnerId = ownerId;
            CallCount++;

            return Task.FromResult(Campaigns);
        }
    }

    private sealed class FakeCurrentUser : ICurrentUser
    {
        public int Id { get; set; } = 1;

        public string Email { get; set; } = "admin@example.com";

        public string Role { get; set; } = Roles.Admin;

        public bool IsAuthenticated { get; set; } = true;

        public bool IsInRole(string role)
        {
            return Role == role;
        }
    }
}