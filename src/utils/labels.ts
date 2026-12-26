/** Human-readable labels for data quality flags. */
export function dataQualityLabel(dq: string | null | undefined): string {
  if (dq === 'complete') return 'Verified';
  if (dq === 'partial') return 'Estimated (unrecorded)';
  return 'Unknown';
}
