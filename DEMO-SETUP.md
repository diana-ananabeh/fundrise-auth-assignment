# FundRise Demo Setup - NEW-01 (#210)

## Development Setup

Use a local development database and PayPal Sandbox only.

Start the backend with:

    $env:ASPNETCORE_ENVIRONMENT = "Development"
    $env:SeedDemoData = "true"
    dotnet run --project src/FundRise.API

Start the Angular frontend using the existing project setup.

## Demo Accounts

| Role | Email | Development Password |
|---|---|---|
| Admin | admin@fundrise.local | Admin@12345 |
| CampaignOwner | demo.owner1@fundrise.local | Demo@12345 |
| Backer | demo.backer1@fundrise.local | Demo@12345 |

These are local development accounts only.

## Demo Campaigns

- Future Learning Lab: Live, goal $5,000.
- Green Neighborhood Project: Live, goal $3,000.
- Books for Every Child: Successful.
- Solar Energy for Schools: Successful.
- Community Sports Center: Failed.
- Additional cancelled, draft, rejected and pending campaigns.

Demo campaigns include category cover images, reward tiers,
campaign updates, and questions with owner replies on live campaigns.

## Prepare Partial Funding and Sold-Out Rewards

1. Log in as the demo Backer.
2. Open [Demo] Future Learning Lab.
3. Select Premium Supporter ($75).
4. Complete payment using PayPal Sandbox.
5. Verify the campaign shows $75 raised and 1.5% funded.
6. Verify Premium Supporter is sold out (1/1).
7. Verify Supporter remains available.

The payment must be completed manually on a fresh database.
Do not repeat the payment if the reward is already sold out.

On an older database, verify that the Premium Supporter
limit is 1. If it is still 100, coordinate a correction
only when no rewards have been claimed.

## Verification

- Admin: dashboard access verified.
- CampaignOwner: reward pledge statistics verified.
- Backer: My Pledges and Sandbox payment verified.
- Repeated development startup: no duplicate records
  for the two new demo campaigns.
- Verify campaign cover images, updates and comments.

## Important Notes

- Never use real payment credentials or production data.
- Historical seeded payment references are simulated.
- Live payment verification uses PayPal Sandbox.
- Existing closed or cancelled campaigns are not reopened.
- Live campaign deadlines are set when first seeded.
- Check campaign deadlines before the scheduled demo.
- Fresh database verification is still required.
- Do not reset a shared database.
- Campaign IDs may differ between databases.
