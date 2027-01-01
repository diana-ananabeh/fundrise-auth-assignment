using FundRise.Core.Entities;
using FundRise.Core.Service;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace FundRise.Infra.Service;

public class PdfReceiptService : IPdfReceiptService
{
    public byte[] GenerateReceipt(Pledge pledge)
    {
        return Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(40);
                page.DefaultTextStyle(x => x.FontSize(12).FontFamily("Lato", "Noto Sans Arabic"));

                page.Header()
                    .Text("FundRise - Payment Receipt")
                    .SemiBold()
                    .FontSize(24)
                    .FontColor(Colors.Blue.Darken2);

                page.Content().PaddingVertical(25).Column(column =>
                {
                    column.Spacing(15);

                    column.Item()
                        .Text("Payment Details")
                        .Bold()
                        .FontSize(18);

                    column.Item().LineHorizontal(1);

                    column.Item()
                        .Text($"Receipt Number: FR-{pledge.Id:D6}");

                    column.Item()
                        .Text($"Campaign: {pledge.Campaign?.Title}");

                    column.Item()
                        .Text($"Amount: {pledge.Amount:F2} USD");

                    column.Item()
                        .Text($"Reward: {pledge.RewardTier?.Title ?? "No Reward"}");

                    column.Item()
                        .Text($"Status: {pledge.Status}");

                    column.Item()
                        .Text($"Payment Date: {pledge.PaidAt:yyyy-MM-dd HH:mm} UTC");

                    column.Item()
                        .Text($"Transaction ID: {pledge.CaptureId}");

                    column.Item().LineHorizontal(1);

                    column.Item()
                        .Text("Thank you for supporting this campaign!")
                        .Italic()
                        .FontColor(Colors.Green.Darken2);
                });

                page.Footer()
                    .AlignCenter()
                    .Text("FundRise | Official Payment Receipt")
                    .FontSize(10)
                    .FontColor(Colors.Grey.Darken1);
            });
        }).GeneratePdf();
    }
}