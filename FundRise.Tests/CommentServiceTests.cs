using FundRise.Core.Constants;
using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Campaigns;
using FundRise.Core.DTOs.Comments;
using FundRise.Core.DTOs.Users;
using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Core.Exceptions;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Core.Validators;
using FundRise.Infra.Service;

namespace FundRise.Tests;

public class CommentServiceTests
{
    private readonly FakeCommentRepository _comments = new();
    private readonly FakeCampaignRepository _campaigns = new();
    private readonly FakeUserRepository _users = new();
    private readonly FakeCurrentUser _currentUser = new();

    private readonly CommentService _service;

    public CommentServiceTests()
    {
        _service = new CommentService(
            _comments,
            _campaigns,
            _users,
            _currentUser,
            new CreateCommentValidator(),
            new CommentPaginationValidator());
    }

    // ==========================================
    // Comment creation tests
    // ==========================================

    [Fact]
    public async Task CreateAsync_ValidComment_CreatesComment()
    {
        var request = new CreateCommentRequest(
            "Great campaign!");

        var result = await _service.CreateAsync(1, request);

        var saved = Assert.Single(_comments.AddedComments);

        Assert.True(result.Id > 0);
        Assert.Equal(saved.Id, result.Id);
        Assert.Equal(1, result.CampaignId);
        Assert.Equal(5, result.UserId);
        Assert.Equal("Test Backer", result.UserName);
        Assert.Equal("/images/backer.png", result.UserPhotoUrl);
        Assert.Equal("Great campaign!", result.Text);
        Assert.Null(result.ParentId);
        Assert.False(saved.IsHidden);
    }

    [Fact]
    public async Task CreateAsync_TextWithSpaces_TrimsText()
    {
        var request = new CreateCommentRequest(
            "   Great campaign!   ");

        var result = await _service.CreateAsync(1, request);

        Assert.Equal("Great campaign!", result.Text);

        var saved = Assert.Single(_comments.AddedComments);

        Assert.Equal("Great campaign!", saved.Text);
    }

    [Fact]
    public async Task CreateAsync_UsesUtcTimestamp()
    {
        var before = DateTime.UtcNow;

        var result = await _service.CreateAsync(
            1,
            new CreateCommentRequest("Great campaign!"));

        var after = DateTime.UtcNow;

        Assert.Equal(DateTimeKind.Utc, result.CreatedAt.Kind);
        Assert.InRange(result.CreatedAt, before, after);

        var saved = Assert.Single(_comments.AddedComments);

        Assert.Equal(result.CreatedAt, saved.CreatedAt);
    }

    [Fact]
    public async Task CreateAsync_UsesAuthenticatedUserId()
    {
        var result = await _service.CreateAsync(
            1,
            new CreateCommentRequest("Great campaign!"));

        Assert.Equal(_currentUser.Id, result.UserId);

        var saved = Assert.Single(_comments.AddedComments);

        Assert.Equal(_currentUser.Id, saved.UserId);
    }

    [Theory]
    [InlineData(CampaignStatus.Live)]
    [InlineData(CampaignStatus.Successful)]
    [InlineData(CampaignStatus.Failed)]
    public async Task CreateAsync_PublicCampaign_AllowsComment(
        CampaignStatus status)
    {
        _campaigns.Status = status;

        var result = await _service.CreateAsync(
            1,
            new CreateCommentRequest("Great campaign!"));

        Assert.NotNull(result);
        Assert.Single(_comments.AddedComments);
    }

    // ==========================================
    // Authentication and validation tests
    // ==========================================

    [Fact]
    public async Task CreateAsync_UnauthenticatedUser_ThrowsUnauthorized()
    {
        _currentUser.IsAuthenticated = false;

        await Assert.ThrowsAsync<UnauthorizedException>(
            () => _service.CreateAsync(
                1,
                new CreateCommentRequest("Great campaign!")));

        Assert.Empty(_comments.AddedComments);
    }

    [Fact]
    public async Task CreateAsync_InactiveUser_ThrowsUnauthorized()
    {
        _users.TestUser!.IsActive = false;

        await Assert.ThrowsAsync<UnauthorizedException>(
            () => _service.CreateAsync(
                1,
                new CreateCommentRequest("Great campaign!")));

        Assert.Empty(_comments.AddedComments);
    }

    [Fact]
    public async Task CreateAsync_MissingUser_ThrowsUnauthorized()
    {
        _users.TestUser = null;

        await Assert.ThrowsAsync<UnauthorizedException>(
            () => _service.CreateAsync(
                1,
                new CreateCommentRequest("Great campaign!")));

        Assert.Empty(_comments.AddedComments);
    }

    [Fact]
    public async Task CreateAsync_InvalidText_ThrowsValidationException()
    {
        await Assert.ThrowsAsync<FluentValidation.ValidationException>(
            () => _service.CreateAsync(
                1,
                new CreateCommentRequest("   ")));

        Assert.Empty(_comments.AddedComments);
    }

    // ==========================================
    // Campaign eligibility tests
    // ==========================================

    [Fact]
    public async Task CreateAsync_MissingCampaign_ThrowsNotFound()
    {
        await Assert.ThrowsAsync<NotFoundException>(
            () => _service.CreateAsync(
                999,
                new CreateCommentRequest("Great campaign!")));

        Assert.Empty(_comments.AddedComments);
    }

    [Theory]
    [InlineData(CampaignStatus.Draft)]
    [InlineData(CampaignStatus.PendingReview)]
    [InlineData(CampaignStatus.Rejected)]
    [InlineData(CampaignStatus.Cancelled)]
    public async Task CreateAsync_PrivateCampaign_ThrowsForbidden(
        CampaignStatus status)
    {
        _campaigns.Status = status;

        await Assert.ThrowsAsync<ForbiddenException>(
            () => _service.CreateAsync(
                1,
                new CreateCommentRequest("Great campaign!")));

        Assert.Empty(_comments.AddedComments);
    }

    // ==========================================
    // Reply restriction tests (BONUS-06)
    // ==========================================

    [Theory]
    [InlineData(10)]
    [InlineData(999)]
    [InlineData(0)]
    [InlineData(-1)]
    public async Task CreateAsync_WithParentId_ThrowsValidationException(
        int parentId)
    {
        var request = new CreateCommentRequest(
            "Reply attempt",
            parentId);

        await Assert.ThrowsAsync<FluentValidation.ValidationException>(
            () => _service.CreateAsync(1, request));

        Assert.Empty(_comments.AddedComments);
    }

    [Fact]
    public async Task CreateAsync_WithExistingParent_RejectsReply()
    {
        _comments.ExistingComments.Add(new Comment
        {
            Id = 10,
            CampaignId = 1,
            UserId = 6,
            Text = "Original comment",
            IsHidden = false,
            CreatedAt = DateTime.UtcNow
        });

        var request = new CreateCommentRequest(
            "I agree!",
            10);

        await Assert.ThrowsAsync<FluentValidation.ValidationException>(
            () => _service.CreateAsync(1, request));

        Assert.Empty(_comments.AddedComments);
    }

    // ==========================================
    // Comment retrieval and authorization tests
    // ==========================================

    [Theory]
    [InlineData(CampaignStatus.Live)]
    [InlineData(CampaignStatus.Successful)]
    [InlineData(CampaignStatus.Failed)]
    public async Task GetByCampaignIdAsync_PublicCampaign_AllowsAnonymous(
        CampaignStatus status)
    {
        _currentUser.IsAuthenticated = false;
        _campaigns.Status = status;

        var result = await _service
            .GetByCampaignIdAsync(1, 1, 10);

        Assert.NotNull(result);
        Assert.Equal(1, _comments.ListCallCount);
    }

    [Theory]
    [InlineData(CampaignStatus.Draft)]
    [InlineData(CampaignStatus.PendingReview)]
    [InlineData(CampaignStatus.Rejected)]
    [InlineData(CampaignStatus.Cancelled)]
    public async Task GetByCampaignIdAsync_PrivateCampaign_RejectsAnonymous(
        CampaignStatus status)
    {
        _currentUser.IsAuthenticated = false;
        _campaigns.Status = status;

        await Assert.ThrowsAsync<UnauthorizedException>(
            () => _service.GetByCampaignIdAsync(1, 1, 10));

        Assert.Equal(0, _comments.ListCallCount);
    }

    [Fact]
    public async Task GetByCampaignIdAsync_UnrelatedUser_ThrowsForbidden()
    {
        _campaigns.Status = CampaignStatus.Draft;

        await Assert.ThrowsAsync<ForbiddenException>(
            () => _service.GetByCampaignIdAsync(1, 1, 10));

        Assert.Equal(0, _comments.ListCallCount);
    }

    [Fact]
    public async Task GetByCampaignIdAsync_CampaignOwner_AllowsAccess()
    {
        _campaigns.Status = CampaignStatus.Draft;
        _currentUser.Id = _campaigns.OwnerId;
        _currentUser.Role = Roles.CampaignOwner;

        var result = await _service
            .GetByCampaignIdAsync(1, 1, 10);

        Assert.NotNull(result);
        Assert.Equal(1, _comments.ListCallCount);
    }

    [Fact]
    public async Task GetByCampaignIdAsync_Admin_AllowsAccess()
    {
        _campaigns.Status = CampaignStatus.Draft;
        _currentUser.Role = Roles.Admin;

        var result = await _service
            .GetByCampaignIdAsync(1, 1, 10);

        Assert.NotNull(result);
        Assert.Equal(1, _comments.ListCallCount);
    }

    [Fact]
    public async Task GetByCampaignIdAsync_MissingCampaign_ThrowsNotFound()
    {
        await Assert.ThrowsAsync<NotFoundException>(
            () => _service.GetByCampaignIdAsync(999, 1, 10));

        Assert.Equal(0, _comments.ListCallCount);
    }

    [Fact]
    public async Task GetByCampaignIdAsync_PassesPaginationToRepository()
    {
        var result = await _service
            .GetByCampaignIdAsync(1, 2, 5);

        Assert.Equal(1, _comments.LastCampaignId);
        Assert.Equal(2, _comments.LastPage);
        Assert.Equal(5, _comments.LastPageSize);
        Assert.Equal(2, result.Page);
        Assert.Equal(5, result.PageSize);
    }

    // ==========================================
    // Pagination validation tests (BONUS-05 alignment)
    // ==========================================

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public async Task GetByCampaignIdAsync_InvalidPage_ThrowsValidationException(
        int page)
    {
        var exception =
            await Assert.ThrowsAsync<FluentValidation.ValidationException>(
                () => _service.GetByCampaignIdAsync(
                    1,
                    page,
                    10));

        Assert.Contains(
            exception.Errors,
            error => error.PropertyName == "Page");

        Assert.Equal(0, _campaigns.LookupCallCount);
        Assert.Equal(0, _comments.ListCallCount);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(51)]
    [InlineData(500)]
    public async Task GetByCampaignIdAsync_InvalidPageSize_ThrowsValidationException(
        int pageSize)
    {
        var exception =
            await Assert.ThrowsAsync<FluentValidation.ValidationException>(
                () => _service.GetByCampaignIdAsync(
                    1,
                    1,
                    pageSize));

        Assert.Contains(
            exception.Errors,
            error => error.PropertyName == "PageSize");

        Assert.Equal(0, _campaigns.LookupCallCount);
        Assert.Equal(0, _comments.ListCallCount);
    }

    [Fact]
    public async Task GetByCampaignIdAsync_BothPaginationParametersInvalid_ThrowsValidationException()
    {
        var exception =
            await Assert.ThrowsAsync<FluentValidation.ValidationException>(
                () => _service.GetByCampaignIdAsync(
                    1,
                    0,
                    51));

        Assert.Contains(
            exception.Errors,
            error => error.PropertyName == "Page");

        Assert.Contains(
            exception.Errors,
            error => error.PropertyName == "PageSize");

        Assert.Equal(0, _campaigns.LookupCallCount);
        Assert.Equal(0, _comments.ListCallCount);
    }

    [Theory]
    [InlineData(1, 1)]
    [InlineData(1, 50)]
    [InlineData(int.MaxValue, 50)]
    public async Task GetByCampaignIdAsync_ValidPaginationBoundaries_PassesValuesToRepository(
        int page,
        int pageSize)
    {
        var result = await _service.GetByCampaignIdAsync(
            1,
            page,
            pageSize);

        Assert.Equal(1, _campaigns.LookupCallCount);
        Assert.Equal(1, _comments.ListCallCount);

        Assert.Equal(1, _comments.LastCampaignId);
        Assert.Equal(page, _comments.LastPage);
        Assert.Equal(pageSize, _comments.LastPageSize);

        Assert.Equal(page, result.Page);
        Assert.Equal(pageSize, result.PageSize);
    }

    // ==========================================
    // Fake Comment Repository
    // ==========================================

    private class FakeCommentRepository : ICommentRepository
    {
        public List<Comment> ExistingComments { get; } = [];

        public List<Comment> AddedComments { get; } = [];

        public int ListCallCount { get; private set; }

        public int LastCampaignId { get; private set; }

        public int LastPage { get; private set; }

        public int LastPageSize { get; private set; }

        public Task AddAsync(
            Comment comment,
            CancellationToken ct = default)
        {
            comment.Id = ExistingComments
                .Concat(AddedComments)
                .Select(c => c.Id)
                .DefaultIfEmpty(0)
                .Max() + 1;

            AddedComments.Add(comment);

            return Task.CompletedTask;
        }

        public Task<Comment?> GetByIdAsync(
            int id,
            CancellationToken ct = default)
        {
            var comment = ExistingComments
                .Concat(AddedComments)
                .FirstOrDefault(c => c.Id == id);

            return Task.FromResult(comment);
        }

        public Task<PagedResult<CommentResponse>>
            GetByCampaignIdAsync(
                int campaignId,
                int page,
                int pageSize,
                CancellationToken ct = default)
        {
            ListCallCount++;

            LastCampaignId = campaignId;
            LastPage = page;
            LastPageSize = pageSize;

            var result = new PagedResult<CommentResponse>(
                Array.Empty<CommentResponse>(),
                0,
                page,
                pageSize);

            return Task.FromResult(result);
        }
    }

    // ==========================================
    // Fake Campaign Repository
    // ==========================================

    private class FakeCampaignRepository : ICampaignRepository
    {
        public int OwnerId { get; set; } = 10;

        public CampaignStatus Status { get; set; } =
            CampaignStatus.Live;

        public int LookupCallCount { get; private set; }

        public Task<(int OwnerId, CampaignStatus Status)?>
            GetOwnerAndStatusAsync(int id)
        {
            LookupCallCount++;

            (int OwnerId, CampaignStatus Status)? result =
                id == 1
                    ? (OwnerId, Status)
                    : null;

            return Task.FromResult(result);
        }

        public Task<Campaign?> GetByIdAsync(int id)
            => throw new NotImplementedException();

        public Task<CampaignDetailsResponse?> GetDetailsAsync(
            int id,
            int maxUpdates)
            => throw new NotImplementedException();

        public Task<PagedResult<CampaignResponse>>
            GetPendingReviewAsync(int page, int pageSize)
            => throw new NotImplementedException();

        public Task<PagedResult<CampaignListItemResponse>>
            GetPublicPagedAsync(
                int page,
                int pageSize,
                CampaignListRequest request)
            => throw new NotImplementedException();

        public Task<PagedResult<CampaignResponse>>
            GetPagedByOwnerIdAsync(
                int ownerId,
                int page,
                int pageSize)
            => throw new NotImplementedException();

        public Task AddAsync(Campaign campaign)
            => throw new NotImplementedException();

        public Task UpdateAsync(Campaign campaign)
            => throw new NotImplementedException();
    }

    // ==========================================
    // Fake User Repository
    // ==========================================

    private class FakeUserRepository : IUserRepository
    {
        public User? TestUser { get; set; } = new User
        {
            Id = 5,
            FullName = "Test Backer",
            Email = "backer@example.com",
            PhoneNumber = "0790000000",
            PhotoUrl = "/images/backer.png",
            IsActive = true
        };

        public Task<User?> GetByIdAsync(int id)
        {
            var result = TestUser?.Id == id
                ? TestUser
                : null;

            return Task.FromResult(result);
        }

        public Task<bool> EmailExistsAsync(string email)
            => throw new NotImplementedException();

        public Task<User?> GetByEmailAsync(string email)
            => throw new NotImplementedException();

        public Task<PagedResult<AdminUserResponse>>
            GetAllAsync(
                string? search,
                int page,
                int pageSize)
            => throw new NotImplementedException();

        public Task AddAsync(User user)
            => throw new NotImplementedException();

        public Task UpdateAsync(User user)
            => throw new NotImplementedException();
    }

    // ==========================================
    // Fake Current User
    // ==========================================

    private class FakeCurrentUser : ICurrentUser
    {
        public bool IsAuthenticated { get; set; } = true;

        public int Id { get; set; } = 5;

        public string Email { get; set; } =
            "backer@example.com";

        public string Role { get; set; } = Roles.Backer;

        public bool IsInRole(string role)
        {
            return IsAuthenticated && Role == role;
        }
    }
}