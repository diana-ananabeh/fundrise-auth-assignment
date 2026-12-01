using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace FundRise.Infra.Migrations
{
    /// <inheritdoc />
    public partial class AddPledgeStatusPaidAtIndex : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateIndex(
                name: "IX_Pledges_Status_PaidAt",
                table: "Pledges",
                columns: new[] { "Status", "PaidAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Pledges_Status_PaidAt",
                table: "Pledges");
        }
    }
}
