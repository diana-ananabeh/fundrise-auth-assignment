using ClosedXML.Excel;
using FundRise.Core.DTOs.Reports;
using FundRise.Core.Enums;
using FundRise.Infra.Service;
using QuestPDF.Infrastructure;
using System.Text;
using Xunit;

namespace FundRise.Tests;

public class FinancialReportGeneratorTests
{
    private static readonly DateOnly StartDate =
        new(2026, 5, 1);

    private static readonly DateOnly EndDate =
        new(2026, 11, 30);

    private readonly ExcelReportGenerator _excelGenerator = new();
    private readonly PdfReportGenerator _pdfGenerator = new();

    public FinancialReportGeneratorTests()
    {
        QuestPDF.Settings.License = LicenseType.Community;
    }

    private static List<CampaignFinancialReportDto> SampleCampaigns()
    {
        return
        [
            new(
                7,
                "Books for Every Child",
                1500m,
                3425m,
                25,
                0m,
                CampaignStatus.Successful,
                new DateTime(2026, 7, 29, 0, 0, 0,
                    DateTimeKind.Utc)),

            new(
                9,
                "Community Sports Center",
                8000m,
                150m,
                2,
                150m,
                CampaignStatus.Failed,
                new DateTime(2026, 10, 27, 0, 0, 0,
                    DateTimeKind.Utc))
        ];
    }

    [Fact]
    public void NetAmount_SubtractsRefundedAmount()
    {
        var campaign = SampleCampaigns()[1];

        Assert.Equal(150m, campaign.RaisedAmount);
        Assert.Equal(150m, campaign.RefundedAmount);
        Assert.Equal(0m, campaign.NetAmount);
    }

    [Fact]
    public void ExcelGenerator_GeneratesValidWorkbook()
    {
        var content = _excelGenerator.Generate(
            SampleCampaigns(), StartDate, EndDate);

        Assert.NotEmpty(content);

        using var stream = new MemoryStream(content);
        using var workbook = new XLWorkbook(stream);

        Assert.Single(workbook.Worksheets);

        var worksheet = workbook.Worksheet(1);

        Assert.Equal(
            "FundRise - Campaign Financial Report",
            worksheet.Cell("A1").GetString());
    }

    [Fact]
    public void ExcelGenerator_ContainsCorrectSummary()
    {
        var content = _excelGenerator.Generate(
            SampleCampaigns(), StartDate, EndDate);

        using var stream = new MemoryStream(content);
        using var workbook = new XLWorkbook(stream);

        var worksheet = workbook.Worksheet(1);

        Assert.Equal(2, worksheet.Cell("B5").GetValue<int>());

        Assert.Equal(3575m,
            worksheet.Cell("D5").GetValue<decimal>());

        Assert.Equal(150m,
            worksheet.Cell("F5").GetValue<decimal>());

        Assert.Equal(3425m,
            worksheet.Cell("H5").GetValue<decimal>());

        Assert.Equal(27,
            worksheet.Cell("B6").GetValue<int>());
    }

    [Fact]
    public void ExcelGenerator_ContainsCorrectCampaignData()
    {
        var content = _excelGenerator.Generate(
            SampleCampaigns(), StartDate, EndDate);

        using var stream = new MemoryStream(content);
        using var workbook = new XLWorkbook(stream);

        var worksheet = workbook.Worksheet(1);

        Assert.Equal(7,
            worksheet.Cell("A9").GetValue<int>());

        Assert.Equal("Books for Every Child",
            worksheet.Cell("B9").GetString());

        Assert.Equal(1500m,
            worksheet.Cell("C9").GetValue<decimal>());

        Assert.Equal(3425m,
            worksheet.Cell("D9").GetValue<decimal>());

        Assert.Equal(25,
            worksheet.Cell("E9").GetValue<int>());

        Assert.Equal("Successful",
            worksheet.Cell("H9").GetString());

        Assert.Equal(150m,
            worksheet.Cell("F10").GetValue<decimal>());

        Assert.Equal(0m,
            worksheet.Cell("G10").GetValue<decimal>());

        Assert.Equal("Failed",
            worksheet.Cell("H10").GetString());
    }

    [Fact]
    public void ExcelGenerator_EmptyCampaigns_GeneratesReport()
    {
        var content = _excelGenerator.Generate(
            [], StartDate, EndDate);

        using var stream = new MemoryStream(content);
        using var workbook = new XLWorkbook(stream);

        var worksheet = workbook.Worksheet(1);

        Assert.Equal(0,
            worksheet.Cell("B5").GetValue<int>());

        Assert.Equal(0m,
            worksheet.Cell("D5").GetValue<decimal>());

        Assert.Equal(0m,
            worksheet.Cell("F5").GetValue<decimal>());

        Assert.Equal(0m,
            worksheet.Cell("H5").GetValue<decimal>());

        Assert.Equal(
            "No campaigns found for the selected date range.",
            worksheet.Cell("A9").GetString());
    }

    [Fact]
    public void PdfGenerator_GeneratesPdfContent()
    {
        var content = _pdfGenerator.Generate(
            SampleCampaigns(), StartDate, EndDate);

        Assert.True(content.Length > 5);

        var header = Encoding.ASCII.GetString(content, 0, 5);

        Assert.Equal("%PDF-", header);
    }

    [Fact]
    public void PdfGenerator_EmptyCampaigns_GeneratesPdf()
    {
        var content = _pdfGenerator.Generate(
            [], StartDate, EndDate);

        Assert.True(content.Length > 5);

        var header = Encoding.ASCII.GetString(content, 0, 5);

        Assert.Equal("%PDF-", header);
    }
    [Fact]
    public void ExcelGenerator_FormulaLikeTitle_IsStoredAsText()
    {
        var campaigns = SampleCampaigns();

        campaigns[0] = campaigns[0] with
        {
            CampaignTitle = "=1+1"
        };

        var content = _excelGenerator.Generate(
            campaigns, StartDate, EndDate);

        using var stream = new MemoryStream(content);
        using var workbook = new XLWorkbook(stream);

        var cell = workbook.Worksheet(1).Cell("B9");

        Assert.False(cell.HasFormula);
        Assert.Equal(XLDataType.Text, cell.DataType);
        Assert.Equal("=1+1", cell.GetString());
    }
    [Fact]
    public void PdfGenerator_LongCampaignTitle_GeneratesPdf()
    {
        var campaigns = SampleCampaigns();

        campaigns[0] = campaigns[0] with
        {
            CampaignTitle = new string('A', 200)
        };

        var content = _pdfGenerator.Generate(
            campaigns, StartDate, EndDate);

        Assert.True(content.Length > 5);

        Assert.Equal("%PDF-",
            Encoding.ASCII.GetString(content, 0, 5));
    }
    [Fact]
    public void PdfGenerator_ArabicCampaignTitle_GeneratesPdf()
    {
        var campaigns = SampleCampaigns();

        campaigns[0] = campaigns[0] with
        {
            CampaignTitle = "حملة دعم تعليم الأطفال في الأردن"
        };

        var content = _pdfGenerator.Generate(
            campaigns, StartDate, EndDate);

        Assert.True(content.Length > 5);

        Assert.Equal("%PDF-",
            Encoding.ASCII.GetString(content, 0, 5));

        
    }
}