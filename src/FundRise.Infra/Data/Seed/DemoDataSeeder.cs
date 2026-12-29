using FundRise.Core.Constants;
using FundRise.Core.Entities;
using FundRise.Core.Enums;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Infra.Data.Seed;

public static class DemoDataSeeder
{
    public const string DemoPassword = "Demo@12345";

    // Main demo data seeding method
    public static async Task SeedAsync(
        AppDbContext db,
        CancellationToken cancellationToken = default)
    {
        await SeedUsersAsync(db, cancellationToken);
        await SeedCampaignsAsync(db, cancellationToken);
        await SeedCoverImagesAsync(db, cancellationToken);
        await SeedRewardTiersAsync(db, cancellationToken);
        await SeedCampaignUpdatesAsync(db, cancellationToken);
        await SeedPledgesAsync(db, cancellationToken);
        await SeedCommentsAsync(db, cancellationToken);
    }

    // ==========================================
    // 1. Seed Campaign Owners and Backers
    // ==========================================

    private static async Task SeedUsersAsync(
        AppDbContext db,
        CancellationToken cancellationToken)
    {
        var ownerRoleId = await db.Roles
            .Where(r => r.Name == Roles.CampaignOwner)
            .Select(r => r.Id)
            .SingleAsync(cancellationToken);

        var backerRoleId = await db.Roles
            .Where(r => r.Name == Roles.Backer)
            .Select(r => r.Id)
            .SingleAsync(cancellationToken);

        var now = DateTime.UtcNow;
        var createdAt = now.AddMonths(-7);

        var passwordHash =
            BCrypt.Net.BCrypt.HashPassword(DemoPassword);

        var users = new List<User>();

        // Create 3 Campaign Owners
        for (var i = 1; i <= 3; i++)
        {
            users.Add(new User
            {
                FullName = $"Demo Campaign Owner {i}",
                Email = $"demo.owner{i}@fundrise.local",
                PhoneNumber = $"079100000{i}",
                PasswordHash = passwordHash,
                RoleId = ownerRoleId,
                IsActive = true,
                CreatedAt = createdAt,
                OwnerRoleGrantedAt = createdAt
            });
        }

        // Create 12 Backers
        for (var i = 1; i <= 12; i++)
        {
            users.Add(new User
            {
                FullName = $"Demo Backer {i}",
                Email = $"demo.backer{i}@fundrise.local",
                PhoneNumber = $"0792000{i:D3}",
                PasswordHash = passwordHash,
                RoleId = backerRoleId,
                IsActive = true,
                CreatedAt = createdAt,
                OwnerRoleGrantedAt = null
            });
        }

        // Prevent duplicate users
        var demoEmails = users
            .Select(u => u.Email)
            .ToList();

        var existingEmails = await db.Users
            .Where(u => demoEmails.Contains(u.Email))
            .Select(u => u.Email)
            .ToListAsync(cancellationToken);

        var missingUsers = users
            .Where(u => !existingEmails.Contains(u.Email))
            .ToList();

        if (missingUsers.Count == 0)
            return;

        db.Users.AddRange(missingUsers);

        await db.SaveChangesAsync(cancellationToken);
    }

    // ==========================================
    // 2. Seed 12 Campaigns
    // ==========================================

    private static async Task SeedCampaignsAsync(
        AppDbContext db,
        CancellationToken cancellationToken)
    {
        var now = DateTime.UtcNow;

        var ownerEmails = Enumerable.Range(1, 3)
            .Select(i => $"demo.owner{i}@fundrise.local")
            .ToList();

        var owners = await db.Users
            .Where(u => ownerEmails.Contains(u.Email))
            .ToDictionaryAsync(
                u => u.Email,
                u => u.Id,
                cancellationToken);

        var categories = await db.Categories
            .ToDictionaryAsync(
                c => c.Name,
                c => c.Id,
                cancellationToken);

        // Historical dates covering six calendar months
        var monthStart = new DateTime(
    now.Year,
    now.Month,
    1,
    0, 0, 0,
    DateTimeKind.Utc);

        // First successful campaign covers months 1-3
        var firstLaunch = monthStart
            .AddMonths(-5)
            .AddDays(-1);

        var firstDuration = 59;

        // Second successful campaign covers months 4-6
        var secondLaunch = monthStart
            .AddMonths(-2)
            .AddDays(-1);

        var secondDuration = 59;
        var campaigns = new List<Campaign>
        {
            // 1. Draft
            CreateCampaign(
                owners["demo.owner1@fundrise.local"],
                categories["Education"],
                "Community Learning Center",
                "Create a learning center for local students.",
                5000m,
                CampaignStatus.Draft,
                now.AddDays(-5),
                30),

            // 2. PendingReview
            CreateCampaign(
                owners["demo.owner2@fundrise.local"],
                categories["Technology"],
                "Digital Skills for Youth",
                "Provide digital skills training for young people.",
                3000m,
                CampaignStatus.PendingReview,
                now.AddDays(-7),
                30),

            // 3. Live
            CreateCampaign(
                owners["demo.owner3@fundrise.local"],
                categories["Environment"],
                "Green Amman Initiative",
                "Support tree planting and green spaces.",
                4000m,
                CampaignStatus.Live,
                now.AddDays(-20),
                60),

            // 4. Live
            CreateCampaign(
                owners["demo.owner1@fundrise.local"],
                categories["Health"],
                "Mobile Health Clinic",
                "Provide healthcare services to rural communities.",
                6000m,
                CampaignStatus.Live,
                now.AddDays(-15),
                45),

            // 5. Live
            CreateCampaign(
                owners["demo.owner2@fundrise.local"],
                categories["Community"],
                "Support Local Artisans",
                "Help local artisans grow their small businesses.",
                2500m,
                CampaignStatus.Live,
                now.AddDays(-10),
                30),

            // 6. Rejected
            CreateCampaign(
                owners["demo.owner3@fundrise.local"],
                categories["Environment"],
                "Smart Recycling Project",
                "Introduce recycling solutions in local communities.",
                3500m,
                CampaignStatus.Rejected,
                now.AddDays(-20),
                30),

            // 7. Successful
            CreateCampaign(
    owners["demo.owner1@fundrise.local"],
    categories["Education"],
    "Books for Every Child",
    "Provide educational books to children.",
    1500m,
    CampaignStatus.Successful,
    firstLaunch.AddDays(-2),
    firstDuration),

            // 8. Successful
            CreateCampaign(
                owners["demo.owner2@fundrise.local"],
                categories["Technology"],
                "Solar Energy for Schools",
                "Install solar energy systems in schools.",
                2500m,
                CampaignStatus.Successful,
                secondLaunch.AddDays(-2),
                secondDuration),

            // 9. Failed
            CreateCampaign(
                owners["demo.owner3@fundrise.local"],
                categories["Community"],
                "Community Sports Center",
                "Build a sports facility for local youth.",
                8000m,
                CampaignStatus.Failed,
                now.AddMonths(-2).AddDays(-5),
                30),

            // 10. Cancelled
            CreateCampaign(
                owners["demo.owner1@fundrise.local"],
                categories["Health"],
                "Rural Healthcare Support",
                "Improve healthcare access in rural areas.",
                4500m,
                CampaignStatus.Cancelled,
                now.AddMonths(-2),
                45)
        };

        // NEW-01: Dedicated live demo campaigns
        campaigns.Add(CreateCampaign(
            owners["demo.owner1@fundrise.local"],
            categories["Education"],
            "Future Learning Lab",
            "Equip students with computers and modern learning resources.",
            5000m,
            CampaignStatus.Live,
            now.AddDays(-3),
            60));

        campaigns.Add(CreateCampaign(
            owners["demo.owner2@fundrise.local"],
            categories["Environment"],
            "Green Neighborhood Project",
            "Create sustainable green spaces for local communities.",
            3000m,
            CampaignStatus.Live,
            now.AddDays(-3),
            60));

        // Validate campaign definitions before insertion
        var duplicateCampaigns = campaigns
            .GroupBy(c => c.Title)
            .Where(g => g.Count() > 1)
            .ToList();

        if (duplicateCampaigns.Count > 0)
        {
            throw new InvalidOperationException(
                "Duplicate campaign definitions found in demo seed data.");
        }

        if (campaigns.Count != 12)
        {
            throw new InvalidOperationException(
                "Exactly 12 demo campaigns are required.");
        }

        // Ensure all campaign statuses are represented
        if (campaigns.Select(c => c.Status)
                .Distinct()
                .Count() !=
            Enum.GetValues<CampaignStatus>().Length)
        {
            throw new InvalidOperationException(
                "Demo campaigns must cover all campaign statuses.");
        }

        // Prevent duplicate demo campaigns in the database
        var demoOwnerIds = owners.Values.ToList();

        var existingCampaigns = await db.Campaigns
            .Where(c => demoOwnerIds.Contains(c.OwnerId) &&
                        c.Title.StartsWith("[Demo] "))
            .Select(c => new
            {
                c.OwnerId,
                c.Title
            })
            .ToListAsync(cancellationToken);

        // Detect previously inserted duplicate campaigns
        if (existingCampaigns
            .GroupBy(c => c.Title)
            .Any(g => g.Count() > 1))
        {
            throw new InvalidOperationException(
                "Duplicate demo campaigns already exist in the database.");
        }

        var missingCampaigns = campaigns
            .Where(c => !existingCampaigns.Any(e =>
                e.OwnerId == c.OwnerId &&
                e.Title == c.Title))
            .ToList();

        if (missingCampaigns.Count == 0)
            return;

        db.Campaigns.AddRange(missingCampaigns);

        await db.SaveChangesAsync(cancellationToken);
    }

    // Helper method to create campaigns
    private static Campaign CreateCampaign(
        int ownerId,
        int categoryId,
        string title,
        string summary,
        decimal goal,
        CampaignStatus status,
        DateTime createdAt,
        int durationDays)
    {
        if (durationDays < 7 || durationDays > 60)
        {
            throw new InvalidOperationException(
                "Demo campaign duration must be between 7 and 60 days.");
        }

        var campaign = new Campaign
        {
            OwnerId = ownerId,
            CategoryId = categoryId,

            Title = $"[Demo] {title}",
            Summary = summary,
            Story = $"{summary} This campaign is part of the FundRise demo dataset.",

            Goal = goal,
            RaisedAmount = 0m,
            BackersCount = 0,

            Status = status,
            DurationDays = durationDays,
            CreatedAt = createdAt,

            CoverImageUrl = null,
            DecisionReason = null
        };

        // Draft campaigns have not been submitted
        if (status == CampaignStatus.Draft)
            return campaign;

        campaign.SubmittedAt = createdAt.AddDays(1);

        // Pending review campaigns have not been launched
        if (status == CampaignStatus.PendingReview)
            return campaign;

        // Rejected campaigns have not been launched
        if (status == CampaignStatus.Rejected)
        {
            campaign.DecisionReason =
                "Additional campaign information is required.";

            return campaign;
        }

        // Public campaigns have launch and end dates
        var launchedAt = createdAt.AddDays(2);
        var endDate = launchedAt.AddDays(durationDays);

        campaign.LaunchedAt = launchedAt;
        campaign.EndDate = endDate;

        if (status == CampaignStatus.Successful ||
            status == CampaignStatus.Failed)
        {
            campaign.ClosedAt = endDate;
        }

        if (status == CampaignStatus.Cancelled)
        {
            campaign.ClosedAt = launchedAt.AddDays(
                durationDays / 2);

            campaign.DecisionReason =
                "Campaign cancelled due to project circumstances.";
        }

        return campaign;
    }

    // ==========================================
    // 3. Seed Reward Tiers
    // ==========================================

    private static async Task SeedRewardTiersAsync(
        AppDbContext db,
        CancellationToken cancellationToken)
    {
        var ownerEmails = Enumerable.Range(1, 3)
            .Select(i => $"demo.owner{i}@fundrise.local")
            .ToList();

        var campaigns = await db.Campaigns
            .Where(c => c.Title.StartsWith("[Demo] ") &&
                        ownerEmails.Contains(c.Owner!.Email))
            .Include(c => c.RewardTiers)
            .ToListAsync(cancellationToken);

        var missingTiers = new List<RewardTier>();

        foreach (var campaign in campaigns)
        {
            // First reward tier
            if (!campaign.RewardTiers.Any(
                t => t.Title == "Supporter"))
            {
                missingTiers.Add(new RewardTier
                {
                    CampaignId = campaign.Id,

                    Title = "Supporter",
                    Description =
                        "Receive a thank-you message and campaign updates.",

                    MinAmount = 25m,
                    Limit = null,
                    ClaimedCount = 0
                });
            }

            // Second reward tier
            if (!campaign.RewardTiers.Any(
                t => t.Title == "Premium Supporter"))
            {
                missingTiers.Add(new RewardTier
                {
                    CampaignId = campaign.Id,

                    Title = "Premium Supporter",
                    Description =
                        "Receive special recognition and exclusive project updates.",

                    MinAmount = 75m,
                    Limit = campaign.Title == "[Demo] Future Learning Lab" ? 1 : 100,
                    ClaimedCount = 0
                });
            }
        }

        // Prevent duplicate reward tiers
        if (missingTiers.Count == 0)
            return;

        db.RewardTiers.AddRange(missingTiers);

        await db.SaveChangesAsync(cancellationToken);
    }

    // ==========================================
    // 4. Seed Campaign Updates
    // ==========================================

    private static async Task SeedCampaignUpdatesAsync(
        AppDbContext db,
        CancellationToken cancellationToken)
    {
        var now = DateTime.UtcNow;

        var ownerEmails = Enumerable.Range(1, 3)
            .Select(i => $"demo.owner{i}@fundrise.local")
            .ToList();

        var campaigns = await db.Campaigns
            .Where(c =>
                c.Title.StartsWith("[Demo] ") &&
                ownerEmails.Contains(c.Owner!.Email) &&
                c.LaunchedAt.HasValue &&
                (
                    c.Status == CampaignStatus.Live ||
                    c.Status == CampaignStatus.Successful ||
                    c.Status == CampaignStatus.Failed ||
                    c.Status == CampaignStatus.Cancelled
                ))
            .Include(c => c.Updates)
            .ToListAsync(cancellationToken);

        var missingUpdates = new List<CampaignUpdate>();

        foreach (var campaign in campaigns)
        {
            var launchedAt = campaign.LaunchedAt!.Value;

            var lastDate = campaign.ClosedAt ?? now;

            if (lastDate > now)
                lastDate = now;

            if (lastDate < launchedAt)
            {
                throw new InvalidOperationException(
                    "Invalid demo campaign update date range.");
            }

            var activeDuration = lastDate - launchedAt;

            var firstUpdateDate = launchedAt.AddTicks(
                activeDuration.Ticks / 3);

            var secondUpdateDate = launchedAt.AddTicks(
                activeDuration.Ticks * 2 / 3);

            // First campaign update
            if (!campaign.Updates.Any(
                u => u.Title == "Campaign Progress Update"))
            {
                missingUpdates.Add(new CampaignUpdate
                {
                    CampaignId = campaign.Id,

                    Title = "Campaign Progress Update",

                    Text =
                        "We are making progress on our project. " +
                        "Thank you to everyone supporting our campaign.",

                    ImageUrl = null,
                    CreatedAt = firstUpdateDate
                });
            }

            // Second campaign update
            if (!campaign.Updates.Any(
                u => u.Title == "Project Milestone"))
            {
                missingUpdates.Add(new CampaignUpdate
                {
                    CampaignId = campaign.Id,

                    Title = "Project Milestone",

                    Text =
                        "Our team has completed an important project milestone. " +
                        "We appreciate your continued support.",

                    ImageUrl = null,
                    CreatedAt = secondUpdateDate
                });
            }
        }

        // Prevent duplicate updates
        if (missingUpdates.Count == 0)
            return;

        db.CampaignUpdates.AddRange(missingUpdates);

        await db.SaveChangesAsync(cancellationToken);
    }

    // ==========================================
    // 5. Seed 64 Historical Demo Pledges
    // ==========================================

    private static async Task SeedPledgesAsync(
        AppDbContext db,
        CancellationToken cancellationToken)
    {
        var backerEmails = Enumerable.Range(1, 12)
            .Select(i => $"demo.backer{i}@fundrise.local")
            .ToList();

        var backers = await db.Users
            .Where(u => backerEmails.Contains(u.Email))
            .OrderBy(u => u.Id)
            .ToListAsync(cancellationToken);

        if (backers.Count != 12)
        {
            throw new InvalidOperationException(
                "Exactly 12 demo backers are required.");
        }

        var ownerEmails = Enumerable.Range(1, 3)
            .Select(i => $"demo.owner{i}@fundrise.local")
            .ToList();

        var campaigns = await db.Campaigns
            .Where(c => c.Title.StartsWith("[Demo] ") &&
                        ownerEmails.Contains(c.Owner!.Email))
            .Include(c => c.RewardTiers)
            .Include(c => c.Pledges)
            .AsSplitQuery()
            .ToListAsync(cancellationToken);

        // Historical pledge distribution
        var plans = new[]
        {
            (
                Title: "[Demo] Books for Every Child",
                Status: CampaignStatus.Successful,
                Counts: new[] { 7, 8, 10 }
            ),
            (
                Title: "[Demo] Solar Energy for Schools",
                Status: CampaignStatus.Successful,
                Counts: new[] { 9, 12, 14 }
            ),
            (
                Title: "[Demo] Community Sports Center",
                Status: CampaignStatus.Failed,
                Counts: new[] { 2 }
            ),
            (
                Title: "[Demo] Rural Healthcare Support",
                Status: CampaignStatus.Cancelled,
                Counts: new[] { 2 }
            )
        };

        foreach (var plan in plans)
        {
            var campaign = campaigns.SingleOrDefault(
                c => c.Title == plan.Title &&
                     c.Status == plan.Status);

            if (campaign is null ||
                !campaign.LaunchedAt.HasValue ||
                !campaign.ClosedAt.HasValue)
            {
                throw new InvalidOperationException(
                    $"Invalid demo campaign: {plan.Title}");
            }

            var launchedAt = campaign.LaunchedAt.Value;
            var closedAt = campaign.ClosedAt.Value;

            if (closedAt < launchedAt ||
                closedAt > DateTime.UtcNow)
            {
                throw new InvalidOperationException(
                    "Invalid historical campaign dates.");
            }

            var launchMonth = new DateTime(
                launchedAt.Year,
                launchedAt.Month,
                1,
                0, 0, 0,
                DateTimeKind.Utc);

            var isRefunded =
                campaign.Status == CampaignStatus.Failed ||
                campaign.Status == CampaignStatus.Cancelled;

            var existingReferences = campaign.Pledges
                .Select(p => p.GatewayReference)
                .ToHashSet();

            // Include historical captured payments
            var fundedBackers = campaign.Pledges
                .Where(p =>
                    p.Status == PledgeStatus.Paid ||
                    p.Status == PledgeStatus.Refunded)
                .Select(p => p.BackerId)
                .ToHashSet();

            var sequence = 0;

            for (var month = 0;
                 month < plan.Counts.Length;
                 month++)
            {
                var start = launchMonth.AddMonths(month);

                var end = start
                    .AddMonths(1)
                    .AddTicks(-1);

                if (start < launchedAt)
                    start = launchedAt;

                if (end > closedAt)
                    end = closedAt;

                if (start > end)
                {
                    throw new InvalidOperationException(
                        $"Invalid demo pledge date range: {campaign.Title}");
                }

                for (var i = 0;
                     i < plan.Counts[month];
                     i++)
                {
                    sequence++;

                    // Stable unique demo payment reference
                    var reference =
                        $"DEMO-SEED-01-{campaign.Id}-{sequence:D3}";

                    // Prevent duplicate demo pledges
                    if (existingReferences.Contains(reference))
                        continue;

                    var backer =
                        backers[(sequence - 1) % backers.Count];

                    var tierTitle = sequence % 2 == 0
                        ? "Premium Supporter"
                        : "Supporter";

                    var tier = campaign.RewardTiers
                        .Single(t => t.Title == tierTitle);

                    // Successful campaigns reach their goals
                    var amount = campaign.Status ==
                        CampaignStatus.Successful
                        ? 100m + (sequence % 4) * 25m
                        : tier.MinAmount + 25m;

                    if (amount < tier.MinAmount)
                        amount = tier.MinAmount;

                    // Validate reward tier availability
                    if (tier.Limit.HasValue &&
                        tier.ClaimedCount >= tier.Limit.Value)
                    {
                        throw new InvalidOperationException(
                            "Demo reward tier limit exceeded.");
                    }

                    // Distribute payments within the month
                    var pledgeDate = start.AddTicks(
                        (end - start).Ticks *
                        (i + 1) /
                        (plan.Counts[month] + 1));

                    var pledge = new Pledge
                    {
                        CampaignId = campaign.Id,
                        BackerId = backer.Id,
                        RewardTierId = tier.Id,

                        Amount = amount,

                        Status = isRefunded
                            ? PledgeStatus.Refunded
                            : PledgeStatus.Paid,

                        // Simulated references, not PayPal transactions
                        GatewayReference = reference,
                        CaptureId = $"DEMO-CAPTURE-{reference}",

                        CreatedAt = pledgeDate,
                        PaidAt = pledgeDate,

                        RefundReference = isRefunded
                            ? $"DEMO-REFUND-{reference}"
                            : null,

                        RefundedAt = isRefunded
                            ? closedAt
                            : null
                    };

                    db.Pledges.Add(pledge);

                    existingReferences.Add(reference);

                    // Preserve historically captured funding
                    campaign.RaisedAmount += pledge.Amount;

                    // Count each backer once per campaign
                    if (fundedBackers.Add(backer.Id))
                    {
                        campaign.BackersCount++;
                    }

                    // Update reward tier reservations
                    tier.ClaimedCount++;
                }
            }

            // Validate successful campaign funding
            if (campaign.Status == CampaignStatus.Successful &&
                campaign.RaisedAmount < campaign.Goal)
            {
                throw new InvalidOperationException(
                    $"Successful demo campaign has not reached its goal: " +
                    campaign.Title);
            }
        }

        // Save pledges and financial updates together
        await db.SaveChangesAsync(cancellationToken);
    }

    private static async Task SeedCommentsAsync(
        AppDbContext db,
        CancellationToken cancellationToken)
    {
        var ownerEmails = Enumerable.Range(1, 3)
            .Select(i => $"demo.owner{i}@fundrise.local")
            .ToList();

        var backer = await db.Users.SingleAsync(
            u => u.Email == "demo.backer1@fundrise.local",
            cancellationToken);

        var campaigns = await db.Campaigns
            .Where(c => c.Title.StartsWith("[Demo] ") &&
                        ownerEmails.Contains(c.Owner!.Email) &&
                        c.Status == CampaignStatus.Live &&
                        c.LaunchedAt.HasValue &&
                        c.EndDate > DateTime.UtcNow)
            .Include(c => c.Comments)
            .ToListAsync(cancellationToken);

        foreach (var campaign in campaigns)
        {
            const string question =
                "[Demo] How will supporters receive project progress updates?";

            const string answer =
                "[Demo] We will publish regular updates on this campaign page.";

            var comment = campaign.Comments.FirstOrDefault(
                c => c.ParentId == null &&
                     c.UserId == backer.Id &&
                     c.Text == question);

            if (comment is null)
            {
                comment = new Comment
                {
                    CampaignId = campaign.Id,
                    UserId = backer.Id,
                    Text = question,
                    CreatedAt = DateTime.UtcNow
                };

                db.Set<Comment>().Add(comment);
            }

            if (!campaign.Comments.Any(
                c => c.ParentId != null &&
                     c.ParentId == comment.Id &&
                     c.UserId == campaign.OwnerId &&
                     c.Text == answer))
            {
                db.Set<Comment>().Add(new Comment
                {
                    CampaignId = campaign.Id,
                    UserId = campaign.OwnerId,
                    Parent = comment,
                    Text = answer,
                    CreatedAt = DateTime.UtcNow
                });
            }
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    private static async Task SeedCoverImagesAsync(
        AppDbContext db,
        CancellationToken cancellationToken)
    {
        var ownerEmails = Enumerable.Range(1, 3)
            .Select(i => $"demo.owner{i}@fundrise.local")
            .ToList();

        var campaigns = await db.Campaigns
            .Where(c => c.Title.StartsWith("[Demo] ") &&
                        ownerEmails.Contains(c.Owner!.Email) &&
                        c.CoverImageUrl == null)
            .Include(c => c.Category)
            .ToListAsync(cancellationToken);

        foreach (var campaign in campaigns)
        {
            campaign.CoverImageUrl = campaign.Category?.Name switch
            {
                "Education" => "/demo/education.svg",
                "Environment" => "/demo/environment.svg",
                "Technology" => "/demo/technology.svg",
                "Health" => "/demo/health.svg",
                "Community" => "/demo/community.svg",
                _ => "/demo/community.svg"
            };
        }

        await db.SaveChangesAsync(cancellationToken);
    }
}
