import type { ScriptableScaleContext } from 'chart.js';

export const DASHBOARD_CHART_COLORS = {
  primary: '#38804A',
  success: '#38804A',
} as const;

export const DASHBOARD_CHART_OPTIONS = {
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
} as const;

function getThemeColor(
  context: ScriptableScaleContext,
  variable: string,
  fallback: string,
): string {
  return (
    getComputedStyle(context.chart.canvas)
      .getPropertyValue(variable)
      .trim() || fallback
  );
}

export const dashboardTickColor = (
  context: ScriptableScaleContext,
): string =>
  getThemeColor(context, '--cd-muted', '#64748b');

export const dashboardGridColor = (
  context: ScriptableScaleContext,
): string =>
  getThemeColor(context, '--cd-border', '#dde5e1');

export const dashboardUsd = new Intl.NumberFormat(
  'en-US',
  {
    style: 'currency',
    currency: 'USD',
  },
);