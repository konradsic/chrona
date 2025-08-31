import type {RawWeekEntry} from "@/lib/types";

export function linearTrend(data: number[]): number[] {
  const n = data.length;
  const x = data.map((_, i) => i);
  const meanX = x.reduce((a, b) => a + b, 0) / n;
  const meanY = data.reduce((a, b) => a + b, 0) / n;
  const num = x.reduce((sum, xi, i) => sum + (xi - meanX) * (data[i] - meanY), 0);
  const den = x.reduce((sum, xi) => sum + (xi - meanX) ** 2, 0);
  const slope = num / den;
  const intercept = meanY - slope * meanX;
  return x.map(xi => intercept + slope * xi);
}


export function runningConsistency(records: Record<string, RawWeekEntry>): Record<string, number> {
  const results: Record<string, number> = {}; // weekKey -> consistency score
  const keys = Object.keys(records);
  const totals = keys.map(v => records[v].total);
  
  for (let i=0; i<keys.length; i++) {
    const weekKey = keys[i];
    const prefix = totals.slice(0, i);
    const mean = prefix.reduce((a, b) => a+b, 0) / prefix.length;
    const variance = prefix.reduce((a, b) => a + (b - mean) ** 2, 0) / prefix.length;
    const stddev = Math.sqrt(variance);
    const consistency = mean > 0 ? 1 - stddev / mean : 0;
    results[weekKey] = consistency;
  }
  return results;
}

export function consistencyTrendlineFull(records: Record<string, RawWeekEntry>): Record<string, number> {
  const result = runningConsistency(records);
  return linearTrend(Object.values(result)).reduce((acc, v, i) => {
    acc[Object.keys(records)[i]] = v;
    return acc;
  }, {} as Record<string, number>);
}
