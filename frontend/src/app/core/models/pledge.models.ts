import type { PledgeStatus } from './pledge-status';

/** FundRise.Core.DTOs.Payments.CreatePledgeRequest */
export interface CreatePledgeRequest {
  campaignId: number;
  amount: number;
  rewardTierId?: number | null;
}

/** FundRise.Core.DTOs.Payments.CreatePledgeResponse */
export interface CreatePledgeResponse {
  pledgeId: number;
  gatewayReference: string;
  approvalUrl: string;
}

/**
 * FundRise.Core.DTOs.Payments.CapturePledgeResponse
 * (CapturePaymentResponse in FE-08 naming)
 */
export interface CapturePaymentResponse {
  pledgeId: number;
  gatewayReference: string;
  captureId: string | null;
  amount: number;
  status: string;
  paidAt: string | null; // ISO DateTime
}

/** FundRise.Core.DTOs.Payments.MyPledgeResponse */
export interface MyPledgeResponse {
  pledgeId: number;
  campaignId: number;
  campaignTitle: string;
  amount: number;
  rewardTitle: string | null;
  status: PledgeStatus | string;
  createdAt: string; // ISO DateTime
  paidAt: string | null;
  canDownloadReceipt: boolean;
}
