const KIB = 1024;
const MIB = KIB * 1024;
const GIB = MIB * 1024;

/** Format a size in bytes the way the listing shows it, like "597 B", "12.3 KB" or "3.09 GB". */
export function formatSize(bytes: number): string {
  if (bytes < KIB) {
    return `${bytes} B`;
  }
  if (bytes < MIB) {
    return `${(bytes / KIB).toFixed(1)} KB`;
  }
  if (bytes < GIB) {
    return `${(bytes / MIB).toFixed(1)} MB`;
  }
  return `${(bytes / GIB).toFixed(2)} GB`;
}

/** Format a UTC timestamp, like 2026-10-18T06:25:31Z, as "2026-10-18 06:25" in UTC. */
export function formatDate(timestamp: string): string {
  return `${timestamp.slice(0, 10)} ${timestamp.slice(11, 16)}`;
}
