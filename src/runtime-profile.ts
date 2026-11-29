type Span = { calls: number; totalMs: number; maxMs: number; over16ms: number };
const spans = new Map<string, Span>();
const longTasks: { at: number; ms: number }[] = [];
if (
  typeof PerformanceObserver !== 'undefined' &&
  PerformanceObserver.supportedEntryTypes.includes('longtask')
) {
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) longTasks.push({ at: entry.startTime, ms: entry.duration });
    if (longTasks.length > 180) longTasks.splice(0, longTasks.length - 180);
  }).observe({ type: 'longtask' });
}
export function measureWork<T>(name: string, work: () => T): T {
  const start = performance.now();
  try {
    return work();
  } finally {
    const ms = performance.now() - start;
    const span = spans.get(name) ?? { calls: 0, totalMs: 0, maxMs: 0, over16ms: 0 };
    span.calls++;
    span.totalMs += ms;
    span.maxMs = Math.max(span.maxMs, ms);
    span.over16ms += Number(ms > 16);
    spans.set(name, span);
    if (ms > 8) {
      performance.measure(name, { start, end: start + ms });
      performance.clearMeasures(name);
    }
  }
}
export function runtimeProfile() {
  return {
    spans: Object.fromEntries(
      [...spans].map(([name, span]) => [name, { ...span, meanMs: span.totalMs / span.calls }]),
    ),
    longTasks: [...longTasks],
  };
}
