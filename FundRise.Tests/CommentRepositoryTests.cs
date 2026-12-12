using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Infra.Data;
using FundRise.Infra.Repository;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Tests;

public class CommentRepositoryTests
{
    public static readonly string FUNDRISE_TEST_POSTGRES = "Host=localhost;Username=postgres;Password=...;";
    private static readonly DateTime BaseDate =
        new(2026, 6, 1, 12, 0, 0, DateTimeKind.Utc);

    private static async Task<AppDbContext> CreateDatabaseAsync()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        var db = new AppDbContext(options);

        db.Roles.Add(new Role
        {
            Id = 1,
            Name = "Backer"
        });

        db.Users.Add(new User
        {
            Id = 1,
            RoleId = 1,
            FullName = "Test Backer",
            Email = "backer@example.com",
            PhoneNumber = "0790000000",
            PasswordHash = "test-hash",
            PhotoUrl = "/images/test.png",
            IsActive = true,
            CreatedAt = BaseDate
        });

        db.Categories.Add(new Category
        {
            Id = 1,
            Name = "Education"
        });

        db.Campaigns.AddRange(
            CreateCampaign(1),
            CreateCampaign(2)
        );

        db.Comments.AddRange(
            CreateComment(1, 1, "First comment",
                BaseDate),

            CreateComment(2, 1, "Second comment",
                BaseDate.AddMinutes(1)),

            CreateComment(3, 1, "Hidden comment",
                BaseDate.AddMinutes(2), true),

            CreateComment(4, 2, "Other campaign comment",
                BaseDate.AddMinutes(3)),

            CreateComment(5, 1, "Reply to first comment",
                BaseDate.AddMinutes(4), parentId: 1)
        );

        await db.SaveChangesAsync();

        db.ChangeTracker.Clear();

        return db;
    }

    private static Campaign CreateCampaign(int id)
    {
        return new Campaign
        {
            Id = id,
            OwnerId = 1,
            CategoryId = 1,
            Title = $"Test Campaign {id}",
            Summary = "Test campaign summary",
            Story = "Test campaign story",
            Goal = 1000m,
            Status = CampaignStatus.Live,
            DurationDays = 30,
            CreatedAt = BaseDate
        };
    }

    private static Comment CreateComment(
        int id,
        int campaignId,
        string text,
        DateTime createdAt,
        bool isHidden = false,
        int? parentId = null)
    {
        return new Comment
        {
            Id = id,
            CampaignId = campaignId,
            UserId = 1,
            ParentId = parentId,
            Text = text,
            IsHidden = isHidden,
            CreatedAt = createdAt
        };
    }

    // =========================================
    // Comment creation tests
    // =========================================

    [Fact]
    public async Task AddAsync_SavesComment()
    {
        await using var db = await CreateDatabaseAsync();

        var repository = new EfCommentRepository(db);

        var comment = new Comment
        {
            CampaignId = 1,
            UserId = 1,
            Text = "New comment",
            IsHidden = false,
            CreatedAt = BaseDate.AddMinutes(5)
        };

        await repository.AddAsync(comment);

        db.ChangeTracker.Clear();

        var saved = await db.Comments
            .AsNoTracking()
            .SingleAsync(c => c.Id == comment.Id);

        Assert.True(saved.Id > 0);
        Assert.Equal("New comment", saved.Text);
        Assert.Equal(1, saved.CampaignId);
        Assert.Equal(1, saved.UserId);
        Assert.False(saved.IsHidden);
        Assert.Null(saved.ParentId);
    }

    // =========================================
    // Comment lookup tests
    // =========================================

    [Fact]
    public async Task GetByIdAsync_ExistingComment_ReturnsComment()
    {
        await using var db = await CreateDatabaseAsync();

        var repository = new EfCommentRepository(db);

        var result = await repository.GetByIdAsync(1);

        Assert.NotNull(result);
        Assert.Equal(1, result.Id);
        Assert.Equal("First comment", result.Text);
    }

    [Fact]
    public async Task GetByIdAsync_MissingComment_ReturnsNull()
    {
        await using var db = await CreateDatabaseAsync();

        var repository = new EfCommentRepository(db);

        var result = await repository.GetByIdAsync(999);

        Assert.Null(result);
    }

    // =========================================
    // Comment visibility tests
    // =========================================

    [Fact]
    public async Task GetByCampaignIdAsync_ExcludesHiddenComments()
    {
        await using var db = await CreateDatabaseAsync();

        var repository = new EfCommentRepository(db);

        var result = await repository
            .GetByCampaignIdAsync(1, 1, 10);

        Assert.Equal(2, result.TotalCount);

        Assert.DoesNotContain(
            result.Items, c => c.Id == 3);
    }

    [Fact]
    public async Task GetByCampaignIdAsync_ExcludesOtherCampaigns()
    {
        await using var db = await CreateDatabaseAsync();

        var repository = new EfCommentRepository(db);

        var result = await repository
            .GetByCampaignIdAsync(1, 1, 10);

        Assert.Equal(2, result.TotalCount);

        Assert.All(result.Items,
            c => Assert.Equal(1, c.CampaignId));

        Assert.DoesNotContain(
            result.Items, c => c.Id == 4);
    }

    // =========================================
    // Pagination tests
    // =========================================

    [Fact]
    public async Task GetByCampaignIdAsync_ReturnsPaginationMetadata()
    {
        await using var db = await CreateDatabaseAsync();

        var repository = new EfCommentRepository(db);

        var result = await repository
            .GetByCampaignIdAsync(1, 1, 2);

        Assert.Equal(2, result.Items.Count);
        Assert.Equal(2, result.TotalCount);
        Assert.Equal(1, result.Page);
        Assert.Equal(2, result.PageSize);
        Assert.Equal(1, result.TotalPages);
    }

    [Fact]
    public async Task GetByCampaignIdAsync_PageTwo_ReturnsRemainingComment()
    {
        await using var db = await CreateDatabaseAsync();

        var repository = new EfCommentRepository(db);

        var firstPage = await repository
            .GetByCampaignIdAsync(1, 1, 1);

        var secondPage = await repository
            .GetByCampaignIdAsync(1, 2, 1);

        var item = Assert.Single(secondPage.Items);

        Assert.Equal(2, secondPage.TotalCount);
        Assert.Equal(2, secondPage.Page);
        Assert.Equal(2, secondPage.TotalPages);

        Assert.Equal(1, item.Id);
        Assert.Equal(5, Assert.Single(item.Replies).Id);
        Assert.Equal(2, Assert.Single(firstPage.Items).Id);

        Assert.DoesNotContain(
            firstPage.Items, c => c.Id == item.Id);
    }

    [Fact]
    public async Task GetByCampaignIdAsync_NoComments_ReturnsEmptyPage()
    {
        await using var db = await CreateDatabaseAsync();

        var repository = new EfCommentRepository(db);

        var result = await repository
            .GetByCampaignIdAsync(999, 1, 10);

        Assert.Empty(result.Items);
        Assert.Equal(0, result.TotalCount);
        Assert.Equal(0, result.TotalPages);
    }

    // =========================================
    // DTO projection tests
    // =========================================

    [Fact]
    public async Task GetByCampaignIdAsync_ReturnsAuthorInformation()
    {
        await using var db = await CreateDatabaseAsync();

        var repository = new EfCommentRepository(db);

        var result = await repository
            .GetByCampaignIdAsync(1, 1, 10);

        Assert.NotEmpty(result.Items);

        var allComments = result.Items.Concat(
            result.Items.SelectMany(c => c.Replies));

        Assert.All(allComments, comment =>
        {
            Assert.Equal(1, comment.UserId);
            Assert.Equal("Test Backer", comment.UserName);
            Assert.Equal(
                "/images/test.png",
                comment.UserPhotoUrl);
        });
    }

    [Fact]
    public async Task GetByCampaignIdAsync_PreservesParentId()
    {
        await using var db = await CreateDatabaseAsync();

        var repository = new EfCommentRepository(db);

        var result = await repository
            .GetByCampaignIdAsync(1, 1, 10);

        var parent = Assert.Single(
            result.Items, c => c.Id == 1);

        var reply = Assert.Single(parent.Replies);

        Assert.Equal(5, reply.Id);
        Assert.Equal(1, reply.ParentId);
        Assert.Equal("Reply to first comment", reply.Text);
        Assert.Empty(reply.Replies);
    }

    // =========================================
    // Sorting tests
    // =========================================

    [Fact]
    public async Task GetByCampaignIdAsync_ReturnsNewestCommentsFirst()
    {
        await using var db = await CreateDatabaseAsync();

        var repository = new EfCommentRepository(db);

        var result = await repository
            .GetByCampaignIdAsync(1, 1, 10);

        Assert.Equal(
            new[] { 2, 1 },
            result.Items.Select(c => c.Id).ToArray());
    }

    [Fact]
    public async Task GetByCampaignIdAsync_SameCreatedAt_OrdersByIdDescending()
    {
        await using var db = await CreateDatabaseAsync();

        db.Comments.AddRange(
            CreateComment(
                6, 1, "Same time comment A",
                BaseDate.AddMinutes(10)),

            CreateComment(
                7, 1, "Same time comment B",
                BaseDate.AddMinutes(10))
        );

        await db.SaveChangesAsync();

        db.ChangeTracker.Clear();

        var repository = new EfCommentRepository(db);

        var result = await repository
            .GetByCampaignIdAsync(1, 1, 10);

        Assert.Equal(
            new[] { 7, 6, 2, 1 },
            result.Items.Select(c => c.Id).ToArray());
    }

    // =========================================
    // Pagination overflow protection
    // =========================================

    [Fact]
    public async Task GetByCampaignIdAsync_VeryLargePage_ReturnsEmptyPage()
    {
        await using var db = await CreateDatabaseAsync();

        var repository = new EfCommentRepository(db);

        var result = await repository
            .GetByCampaignIdAsync(1, int.MaxValue, 50);

        Assert.Empty(result.Items);
        Assert.Equal(2, result.TotalCount);
        Assert.Equal(int.MaxValue, result.Page);
        Assert.Equal(50, result.PageSize);
        Assert.Equal(1, result.TotalPages);
    }

    // =========================================
    // BONUS-08: Hidden parent and reply visibility
    // =========================================

    [Fact]
    public async Task GetByCampaignIdAsync_HiddenParent_ExcludesItsVisibleReply()
    {
        await using var db = await CreateDatabaseAsync();

        var parent = await db.Comments
            .SingleAsync(c => c.Id == 1);

        parent.IsHidden = true;

        await db.SaveChangesAsync();

        db.ChangeTracker.Clear();

        var repository = new EfCommentRepository(db);

        var result = await repository
            .GetByCampaignIdAsync(1, 1, 10);

        Assert.DoesNotContain(
            result.Items, c => c.Id == 1);

        Assert.DoesNotContain(
            result.Items.SelectMany(c => c.Replies),
            c => c.Id == 5);

        var visibleComment = Assert.Single(result.Items);

        Assert.Equal(2, visibleComment.Id);
        Assert.Equal(1, result.TotalCount);
    }

    [Fact]
    public async Task GetByCampaignIdAsync_HiddenReply_DoesNotHideParent()
    {
        await using var db = await CreateDatabaseAsync();

        var reply = await db.Comments
            .SingleAsync(c => c.Id == 5);

        reply.IsHidden = true;

        await db.SaveChangesAsync();

        db.ChangeTracker.Clear();

        var repository = new EfCommentRepository(db);

        var result = await repository
            .GetByCampaignIdAsync(1, 1, 10);

        Assert.DoesNotContain(
            result.Items.SelectMany(c => c.Replies),
            c => c.Id == 5);

        var visibleParent = Assert.Single(
            result.Items, c => c.Id == 1);

        Assert.Empty(visibleParent.Replies);

        Assert.Equal(2, result.TotalCount);
        Assert.Equal(2, result.Items.Count);
    }

    [Fact]
    public async Task GetByCampaignIdAsync_HiddenParentsAndReplies_AreExcludedFromPagination()
    {
        await using var db = await CreateDatabaseAsync();

        db.Comments.AddRange(
            CreateComment(
                6,
                1,
                "Visible reply to hidden parent",
                BaseDate.AddMinutes(10),
                parentId: 3),

            CreateComment(
                7,
                1,
                "Hidden reply to visible parent",
                BaseDate.AddMinutes(11),
                isHidden: true,
                parentId: 2)
        );

        await db.SaveChangesAsync();

        db.ChangeTracker.Clear();

        var repository = new EfCommentRepository(db);

        var firstPage = await repository
            .GetByCampaignIdAsync(1, 1, 2);

        var secondPage = await repository
            .GetByCampaignIdAsync(1, 2, 2);

        Assert.Equal(2, firstPage.TotalCount);
        Assert.Equal(2, secondPage.TotalCount);

        Assert.Equal(1, firstPage.TotalPages);
        Assert.Equal(1, secondPage.TotalPages);

        Assert.Equal(2, firstPage.Items.Count);
        Assert.Empty(secondPage.Items);

        var parent = Assert.Single(
            firstPage.Items, c => c.Id == 1);

        Assert.Equal(
            5, Assert.Single(parent.Replies).Id);

        var returnedIds = firstPage.Items
            .Concat(secondPage.Items)
            .Select(c => c.Id)
            .ToArray();

        Assert.Equal(
            new[] { 2, 1 },
            returnedIds);

        Assert.DoesNotContain(3, returnedIds);
        Assert.DoesNotContain(6, returnedIds);
        Assert.DoesNotContain(7, returnedIds);

        var replyIds = firstPage.Items
            .SelectMany(c => c.Replies)
            .Select(c => c.Id)
            .ToArray();

        Assert.Equal(new[] { 5 }, replyIds);
    }

    [Fact]
    public async Task GetByCampaignIdAsync_HiddenParentAndReply_RemainInDatabase()
    {
        await using var db = await CreateDatabaseAsync();

        var parent = await db.Comments
            .SingleAsync(c => c.Id == 1);

        parent.IsHidden = true;

        await db.SaveChangesAsync();

        db.ChangeTracker.Clear();

        var repository = new EfCommentRepository(db);

        var result = await repository
            .GetByCampaignIdAsync(1, 1, 10);

        Assert.DoesNotContain(
            result.Items, c => c.Id == 1);

        Assert.DoesNotContain(
            result.Items.SelectMany(c => c.Replies),
            c => c.Id == 5);

        var storedParent = await repository
            .GetByIdAsync(1);

        var storedReply = await repository
            .GetByIdAsync(5);

        Assert.NotNull(storedParent);
        Assert.NotNull(storedReply);

        Assert.True(storedParent.IsHidden);
        Assert.False(storedReply.IsHidden);
        Assert.Equal(1, storedReply.ParentId);

        Assert.Equal(
            "Reply to first comment",
            storedReply.Text);

        Assert.Equal(5, await db.Comments.CountAsync());
    }

    // =========================================
    // BONUS-07: Nested reply retrieval
    // =========================================

    [Fact]
    public async Task GetByCampaignIdAsync_CommentWithoutReplies_ReturnsEmptyCollection()
    {
        await using var db = await CreateDatabaseAsync();

        var repository = new EfCommentRepository(db);

        var result = await repository
            .GetByCampaignIdAsync(1, 1, 10);

        var parent = Assert.Single(
            result.Items, c => c.Id == 2);

        Assert.Empty(parent.Replies);

        Assert.All(
            result.Items,
            c => Assert.Null(c.ParentId));
    }

    [Fact]
    public async Task GetByCampaignIdAsync_MultipleReplies_OrdersByDateThenIdAscending()
    {
        await using var db = await CreateDatabaseAsync();

        db.Comments.AddRange(
            CreateComment(
                6,
                1,
                "Earlier reply",
                BaseDate.AddMinutes(2),
                parentId: 1),

            CreateComment(
                7,
                1,
                "Same time reply",
                BaseDate.AddMinutes(4),
                parentId: 1)
        );

        await db.SaveChangesAsync();

        db.ChangeTracker.Clear();

        var repository = new EfCommentRepository(db);

        var result = await repository
            .GetByCampaignIdAsync(1, 1, 10);

        var parent = Assert.Single(
            result.Items, c => c.Id == 1);

        Assert.Equal(
            new[] { 6, 5, 7 },
            parent.Replies
                .Select(r => r.Id)
                .ToArray());

        Assert.Equal(2, result.TotalCount);
    }

    [Fact]
    public async Task GetByCampaignIdAsync_ReplyFromAnotherCampaign_IsExcluded()
    {
        await using var db = await CreateDatabaseAsync();

        db.Comments.Add(
            CreateComment(
                6,
                2,
                "Cross-campaign reply",
                BaseDate.AddMinutes(5),
                parentId: 1));

        await db.SaveChangesAsync();

        db.ChangeTracker.Clear();

        var repository = new EfCommentRepository(db);

        var result = await repository
            .GetByCampaignIdAsync(1, 1, 10);

        var parent = Assert.Single(
            result.Items, c => c.Id == 1);

        Assert.Equal(
            5, Assert.Single(parent.Replies).Id);
    }

    [Fact]
    public async Task GetByCampaignIdAsync_ReplyToReply_IsNotReturned()
    {
        await using var db = await CreateDatabaseAsync();

        db.Comments.Add(
            CreateComment(
                6,
                1,
                "Nested reply",
                BaseDate.AddMinutes(5),
                parentId: 5));

        await db.SaveChangesAsync();

        db.ChangeTracker.Clear();

        var repository = new EfCommentRepository(db);

        var result = await repository
            .GetByCampaignIdAsync(1, 1, 10);

        var parent = Assert.Single(
            result.Items, c => c.Id == 1);

        var reply = Assert.Single(parent.Replies);

        Assert.Equal(5, reply.Id);
        Assert.Empty(reply.Replies);

        Assert.DoesNotContain(
            result.Items, c => c.Id == 6);
    }

    [Fact]
    public async Task GetByCampaignIdAsync_PageSizeOne_KeepsAllRepliesWithParent()
    {
        await using var db = await CreateDatabaseAsync();

        db.Comments.Add(
            CreateComment(
                6,
                1,
                "Another reply",
                BaseDate.AddMinutes(5),
                parentId: 1));

        await db.SaveChangesAsync();

        db.ChangeTracker.Clear();

        var repository = new EfCommentRepository(db);

        var firstPage = await repository
            .GetByCampaignIdAsync(1, 1, 1);

        var secondPage = await repository
            .GetByCampaignIdAsync(1, 2, 1);

        Assert.Equal(2, firstPage.TotalCount);
        Assert.Equal(2, secondPage.TotalCount);

        Assert.Empty(
            Assert.Single(firstPage.Items).Replies);

        var parent = Assert.Single(secondPage.Items);

        Assert.Equal(1, parent.Id);

        Assert.Equal(
            new[] { 5, 6 },
            parent.Replies
                .Select(r => r.Id)
                .ToArray());
    }
}
