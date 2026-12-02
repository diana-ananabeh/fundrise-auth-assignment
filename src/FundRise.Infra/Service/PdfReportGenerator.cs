using System.Globalization;
using FundRise.Core.DTOs.Reports;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace FundRise.Infra.Service;

public class PdfReportGenerator
{
    public byte[] Generate(
        IReadOnlyList<CampaignFinancialReportDto> campaigns,
        DateOnly startDate,
        DateOnly endDate)
    {
        var totalRaised =
            campaigns.Sum(c => c.RaisedAmount);

        var totalRefunded =
            campaigns.Sum(c => c.RefundedAmount);

        var totalNet =
            campaigns.Sum(c => c.NetAmount);

        var totalPledges =
            campaigns.Sum(c => c.PledgeCount);

        return Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4.Landscape());
                page.Margin(30);

                page.DefaultTextStyle(x => x
    .FontFamily("Lato", "Noto Sans Arabic")
    .FontSize(10));

                // Report header
                page.Header().Column(header =>
                {
                    header.Spacing(5);

                    header.Item()
                        .Text("FundRise - Campaign Financial Report")
                        .SemiBold()
                        .FontSize(22)
                        .FontColor(Colors.Blue.Darken2);

                    header.Item()
                        .Text(
                            $"Campaign closure period (UTC): " +
                            $"{startDate:yyyy-MM-dd} to " +
                            $"{endDate:yyyy-MM-dd}")
                        .FontSize(11);

                    header.Item()
                        .Text(
                            "Currency: USD | Lifetime totals as of export time")
                        .FontSize(9)
                        .FontColor(Colors.Grey.Darken1);

                    header.Item()
                        .PaddingTop(5)
                        .LineHorizontal(1)
                        .LineColor(Colors.Blue.Darken2);
                });

                // Report content
                page.Content()
                    .PaddingVertical(15)
                    .Column(column =>
                    {
                        column.Spacing(15);

                        // Financial summary
                        column.Item().Row(row =>
                        {
                            row.Spacing(8);

                            row.RelativeItem().Element(c =>
                                SummaryCard(
                                    c,
                                    "Campaigns",
                                    campaigns.Count.ToString()));

                            row.RelativeItem().Element(c =>
                                SummaryCard(
                                    c,
                                    "Gross Raised",
                                    FormatMoney(totalRaised)));

                            row.RelativeItem().Element(c =>
                                SummaryCard(
                                    c,
                                    "Refunded",
                                    FormatMoney(totalRefunded)));

                            row.RelativeItem().Element(c =>
                                SummaryCard(
                                    c,
                                    "Net after refunds",
                                    FormatMoney(totalNet)));

                            row.RelativeItem().Element(c =>
                                SummaryCard(
                                    c,
                                    "Total Pledges",
                                    totalPledges.ToString()));
                        });

                        column.Item()
                            .Text("Campaign Financial Details")
                            .Bold()
                            .FontSize(14)
                            .FontColor(Colors.Blue.Darken2);

                        // Financial details table
                        column.Item().Table(table =>
                        {
                            table.ColumnsDefinition(columns =>
                            {
                                columns.RelativeColumn(0.6f);
                                columns.RelativeColumn(2.5f);
                                columns.RelativeColumn(1.2f);
                                columns.RelativeColumn(1.3f);
                                columns.RelativeColumn(0.8f);
                                columns.RelativeColumn(1.3f);
                                columns.RelativeColumn(1.3f);
                                columns.RelativeColumn(1.2f);
                                columns.RelativeColumn(1.3f);
                            });

                            // Repeated table headers
                            table.Header(header =>
                            {
                                string[] headers =
                                [
                                    "ID",
                                    "Campaign",
                                    "Goal",
                                    "Gross Raised",
                                    "Pledges",
                                    "Refunded",
                                    "Net after refunds",
                                    "Final Status",
                                    "Closed Date"
                                ];

                                foreach (var title in headers)
                                {
                                    header.Cell()
                                        .Element(HeaderCell)
                                        .Text(title)
                                        .Bold()
                                        .FontColor(Colors.White);
                                }
                            });

                            // Campaign rows
                            foreach (var campaign in campaigns)
                            {
                                table.Cell()
                                    .Element(BodyCell)
                                    .Text(campaign.CampaignId.ToString());

                                table.Cell()
                                    .Element(BodyCell)
                                    .Text(campaign.CampaignTitle);

                                table.Cell()
                                    .Element(BodyCell)
                                    .AlignRight()
                                    .Text(FormatMoney(campaign.Goal));

                                table.Cell()
                                    .Element(BodyCell)
                                    .AlignRight()
                                    .Text(FormatMoney(campaign.RaisedAmount));

                                table.Cell()
                                    .Element(BodyCell)
                                    .AlignCenter()
                                    .Text(campaign.PledgeCount.ToString());

                                table.Cell()
                                    .Element(BodyCell)
                                    .AlignRight()
                                    .Text(FormatMoney(campaign.RefundedAmount));

                                table.Cell()
                                    .Element(BodyCell)
                                    .AlignRight()
                                    .Text(FormatMoney(campaign.NetAmount));

                                table.Cell()
                                    .Element(BodyCell)
                                    .Text(campaign.Status.ToString())
                                    .SemiBold();

                                table.Cell()
                                    .Element(BodyCell)
                                    .Text(
                                        campaign.ClosedAt
                                            .ToString("yyyy-MM-dd"));
                            }

                            // Empty report handling
                            if (campaigns.Count == 0)
                            {
                                table.Cell()
                                    .ColumnSpan(9)
                                    .Element(BodyCell)
                                    .AlignCenter()
                                    .Text(
                                        "No campaigns found for the selected date range.")
                                    .Italic();
                            }
                        });


                        // Financial calculation notes
                        column.Item()
                            .Text(
                                "Gross raised includes paid and refunded pledges. " +
                                "Net after refunds equals gross raised minus completed refunds. " +
                                "Failed and cancelled campaigns may still have pending refunds.")
                            .FontSize(9)
                            .FontColor(Colors.Grey.Darken1);
                    });

                // Page footer
                page.Footer()
                    .AlignCenter()
                    .Text(text =>
                    {
                        text.Span(
                            "FundRise | Campaign Financial Report | Page ");

                        text.CurrentPageNumber();

                        text.Span(" of ");

                        text.TotalPages();
                    });
            });
        }).GeneratePdf();
    }

    private static string FormatMoney(decimal amount)
    {
        return amount.ToString(
            "N2",
            CultureInfo.InvariantCulture);
    }

    private static IContainer HeaderCell(IContainer container)
    {
        return container
            .Background(Colors.Blue.Darken2)
            .Padding(6)
            .AlignMiddle();
    }

    private static IContainer BodyCell(IContainer container)
    {
        return container
            .BorderBottom(1)
            .BorderColor(Colors.Grey.Lighten2)
            .Padding(6)
            .AlignMiddle();
    }

    private static void SummaryCard(
        IContainer container,
        string title,
        string value)
    {
        container
            .Background(Colors.Blue.Lighten5)
            .Padding(10)
            .Column(column =>
            {
                column.Spacing(5);

                column.Item()
                    .Text(title)
                    .FontSize(9)
                    .FontColor(Colors.Grey.Darken2);

                column.Item()
                    .Text(value)
                    .Bold()
                    .FontSize(14)
                    .FontColor(Colors.Blue.Darken2);
            });
    }
}