namespace FundRise.Core.Service;

public interface IRefundService
{
    // FR-21: Refund every Paid pledge of a Failed or Cancelled campaign
    Task RefundCampaignPledgesAsync(int campaignId);
}
