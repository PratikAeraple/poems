export type TrendPoint = { label: string; value: number; sessions?: number };

/** Map recorded values into a stable, non-negative SVG plotting area. */
export function trendCoordinates(points: TrendPoint[], width = 720, height = 220) {
  const safe = points.slice(-30).map((point) => ({ ...point, value: Number.isFinite(point.value) ? Math.max(0, point.value) : 0, ...(point.sessions !== undefined ? { sessions: Number.isFinite(point.sessions) ? Math.max(0, point.sessions) : 0 } : {}) }));
  const max = Math.max(1, ...safe.flatMap((point) => [point.value, ...(point.sessions === undefined ? [] : [point.sessions])]));
  const left = 34;
  const right = width - 12;
  const top = 18;
  const bottom = height - 28;
  const span = Math.max(1, safe.length - 1);
  return safe.map((point, index) => ({
    ...point,
    x: safe.length === 1 ? (left + right) / 2 : left + (right - left) * index / span,
    y: bottom - (bottom - top) * point.value / max,
    ...(point.sessions === undefined ? {} : { sessionsY: bottom - (bottom - top) * point.sessions / max }),
  }));
}
