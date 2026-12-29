import type { ScriptableScaleContext } from 'chart.js';
import type { AppTheme } from '../../core/theme/theme.service';

export const DASHBOARD_CHART_COLORS = {
  primary: '#676f9d',
  success: '#676f9d',
} as const;

export function dashboardChartColors(theme: AppTheme) {
  return theme === 'dark'
    ? { primary: '#f9b17a', success: '#f9b17a' }
    : DASHBOARD_CHART_COLORS;
}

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
  getThemeColor(context, '--cd-muted', '#565c80');

export const dashboardGridColor = (
  context: ScriptableScaleContext,
): string =>
  getThemeColor(context, '--cd-border', '#d7d3e6');

export const dashboardUsd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});