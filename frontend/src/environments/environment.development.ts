export const environment = {
  production: false,
  apiUrl: 'http://localhost:5288/api',
  apiOrigin: 'http://localhost:5288',
  // Must match the backend PayPal:BaseUrl environment.
  // Sandbox: www.sandbox.paypal.com
  // Live: www.paypal.com
  // Switch to Live only after team lead approval.
  paypalApprovalHost: 'www.sandbox.paypal.com',
};
