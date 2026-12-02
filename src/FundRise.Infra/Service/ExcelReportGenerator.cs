using ClosedXML.Excel;
using FundRise.Core.DTOs.Reports;

namespace FundRise.Infra.Service;

public class ExcelReportGenerator
{
    public byte[] Generate(
        IReadOnlyList<CampaignFinancialReportDto> campaigns,
        DateOnly startDate,
        DateOnly endDate)
    {
        using var workbook = new XLWorkbook();

        var worksheet = workbook.Worksheets.Add(
            "Campaign Financial Report");

        // Report title
        worksheet.Range("A1:I1").Merge();

        worksheet.Cell("A1").Value =
            "FundRise - Campaign Financial Report";

        worksheet.Range("A1:I1").Style.Font.Bold = true;
        worksheet.Range("A1:I1").Style.Font.FontSize = 18;
        worksheet.Range("A1:I1").Style.Font.FontColor =
            XLColor.White;

        worksheet.Range("A1:I1").Style.Fill.BackgroundColor =
            XLColor.FromHtml("#1E40AF");

        worksheet.Row(1).Height = 32;

        // Reporting period
        worksheet.Range("A2:I2").Merge();

        worksheet.Cell("A2").Value =
            $"Campaign closure period (UTC): " +
            $"{startDate:yyyy-MM-dd} to {endDate:yyyy-MM-dd}";

        worksheet.Range("A3:I3").Merge();

        worksheet.Cell("A3").Value =
    "Currency: USD | Lifetime totals as of export time. " +
    "Failed and cancelled campaigns may still have pending refunds.";
        // Summary section
        worksheet.Cell("A5").Value = "Total Campaigns";
        worksheet.Cell("B5").Value = campaigns.Count;

        worksheet.Cell("C5").Value = "Gross Raised";
        worksheet.Cell("D5").Value =
            campaigns.Sum(c => c.RaisedAmount);

        worksheet.Cell("E5").Value = "Total Refunded";
        worksheet.Cell("F5").Value =
            campaigns.Sum(c => c.RefundedAmount);

        worksheet.Cell("G5").Value = "Net after refunds";
        worksheet.Cell("H5").Value =
            campaigns.Sum(c => c.NetAmount);

        worksheet.Cell("A6").Value = "Total Pledges";
        worksheet.Cell("B6").Value =
            campaigns.Sum(c => c.PledgeCount);

        worksheet.Range("A5:I6").Style.Font.Bold = true;

        worksheet.Range("A5:I6").Style.Fill.BackgroundColor =
            XLColor.FromHtml("#DBEAFE");

        const string moneyFormat = "#,##0.00";

        worksheet.Cell("D5").Style.NumberFormat.Format =
            moneyFormat;

        worksheet.Cell("F5").Style.NumberFormat.Format =
            moneyFormat;

        worksheet.Cell("H5").Style.NumberFormat.Format =
            moneyFormat;

        // Table headers
        const int headerRow = 8;

        string[] headers =
        [
            "Campaign ID",
            "Campaign Title",
            "Goal (USD)",
            "Gross Raised (USD)",
            "Pledge Count",
            "Refunded (USD)",
            "Net after refunds (USD)",
            "Final Status",
            "Closed Date (UTC)"
        ];

        for (var i = 0; i < headers.Length; i++)
        {
            worksheet.Cell(headerRow, i + 1).Value =
                headers[i];
        }

        var headerRange =
            worksheet.Range(headerRow, 1, headerRow, 9);

        headerRange.Style.Font.Bold = true;
        headerRange.Style.Font.FontColor = XLColor.White;

        headerRange.Style.Fill.BackgroundColor =
            XLColor.FromHtml("#2563EB");

        headerRange.Style.Alignment.Vertical =
            XLAlignmentVerticalValues.Center;

        worksheet.Row(headerRow).Height = 25;

        // Campaign data
        var row = headerRow + 1;

        foreach (var campaign in campaigns)
        {
            worksheet.Cell(row, 1).Value =
                campaign.CampaignId;

            worksheet.Cell(row, 2).Value =
                campaign.CampaignTitle;

            worksheet.Cell(row, 3).Value =
                campaign.Goal;

            worksheet.Cell(row, 4).Value =
                campaign.RaisedAmount;

            worksheet.Cell(row, 5).Value =
                campaign.PledgeCount;

            worksheet.Cell(row, 6).Value =
                campaign.RefundedAmount;

            worksheet.Cell(row, 7).Value =
                campaign.NetAmount;

            worksheet.Cell(row, 8).Value =
                campaign.Status.ToString();

            worksheet.Cell(row, 9).Value =
                campaign.ClosedAt;

            // Financial number formatting
            foreach (var column in new[] { 3, 4, 6, 7 })
            {
                worksheet.Cell(row, column)
                    .Style.NumberFormat.Format = moneyFormat;
            }

            worksheet.Cell(row, 9)
                .Style.DateFormat.Format = "yyyy-mm-dd";

            // Alternating row colors
            if (row % 2 == 0)
            {
                worksheet.Range(row, 1, row, 9)
                    .Style.Fill.BackgroundColor =
                        XLColor.FromHtml("#EFF6FF");
            }

            // Status formatting
            worksheet.Cell(row, 8).Style.Font.Bold = true;

            worksheet.Cell(row, 8).Style.Font.FontColor =
                campaign.Status.ToString() switch
                {
                    "Successful" => XLColor.DarkGreen,
                    "Failed" => XLColor.DarkRed,
                    "Cancelled" => XLColor.DarkOrange,
                    _ => XLColor.Black
                };

            row++;
        }

        // Empty report handling
        if (campaigns.Count == 0)
        {
            worksheet.Range(row, 1, row, 9).Merge();

            worksheet.Cell(row, 1).Value =
                "No campaigns found for the selected date range.";

            worksheet.Cell(row, 1).Style.Font.Italic = true;
        }
        else
        {
            var dataRange =
                worksheet.Range(headerRow, 1, row - 1, 9);

            dataRange.SetAutoFilter();

            dataRange.Style.Border.OutsideBorder =
                XLBorderStyleValues.Thin;

            dataRange.Style.Border.InsideBorder =
                XLBorderStyleValues.Thin;
        }

        // Final worksheet formatting
        worksheet.SheetView.FreezeRows(headerRow);

        worksheet.Columns().AdjustToContents();

        worksheet.Column(1).Width = 20;
        worksheet.Column(2).Width = 42;
        worksheet.Column(3).Width = 18;
        worksheet.Column(4).Width = 23;
        worksheet.Column(5).Width = 19;
        worksheet.Column(6).Width = 20;
        worksheet.Column(7).Width = 24;
        worksheet.Column(8).Width = 18;
        worksheet.Column(9).Width = 24;

        worksheet.Column(2).Style.Alignment.WrapText = true;

        if (campaigns.Count > 0)
        {
            worksheet.Rows(headerRow + 1, row - 1)
                .AdjustToContents();
        }

        // Generate the Excel file in memory
        using var stream = new MemoryStream();

        workbook.SaveAs(stream);

        return stream.ToArray();
    }
}