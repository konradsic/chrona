export interface RawWeekEntry {
  total: number;
  daily_average?: number;
  categories?: Record<string, number>;
  projects?: Record<string, number>;
  languages?: Record<string, number>;
  editors?: Record<string, number>;
  operating_systems?: Record<string, number>;
}
