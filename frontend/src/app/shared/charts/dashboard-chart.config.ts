export const DASHBOARD_CHART_COLORS = {
  primary: '#5d87ff',
  success: '#13b99e',
} as const;

export const DASHBOARD_CHART_OPTIONS = {
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
} as const;

export const dashboardUsd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});