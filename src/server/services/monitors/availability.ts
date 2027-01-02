import { and, eq, gte, isNotNull, lte, sql } from "drizzle-orm";

import type {
  MonitorAvailabilityDto,
  MonitorRange,
  MonitorSeriesDto,
  MonitorSeriesPointDto,
} from "@/shared/types";

import type { Database } from "../../db/client";
import { checks, dailySummaries } from "../../db/schema";

export const DAY_MS = 24 * 60 * 60 * 1000;
export const HALF_HOUR_MS = 30 * 60 * 1000;
export const SERIES_24H_POINTS = 48;

export function startOfUtcDay(timestamp: number): number {
  return Math.floor(timestamp / DAY_MS) * DAY_MS;
}

export function utcDayKey(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

export function bucket24hStart(timestamp: number): number {
  return Math.floor(timestamp / HALF_HOUR_MS) * HALF_HOUR_MS;
}

/** Sem verificações na janela o resultado é `null`, nunca um 100% artificial. */
export function availabilityRatio(upChecks: number, totalChecks: number): number | null {
  if (totalChecks <= 0) {
    return null;
  }
  return Math.min(1, Math.max(0, upChecks / totalChecks));
}

async function summariesAvailability(
  db: Database,
  monitorId: string,
  startDay: string,
  endDay: string,
): Promise<number | null> {
  const [row] = await db
    .select({
      total: sql<number>`coalesce(sum(${dailySummaries.totalChecks}), 0)`,
      up: sql<number>`coalesce(sum(${dailySummaries.upChecks}), 0)`,
    })
    .from(dailySummaries)
    .where(
      and(
        eq(dailySummaries.monitorId, monitorId),
        gte(dailySummaries.day, startDay),
        lte(dailySummaries.day, endDay),
      ),
    );

  return availabilityRatio(Number(row?.up ?? 0), Number(row?.total ?? 0));
}

/**
 * Disponibilidade do monitor:
 * - 24 h: janela rolante sobre as verificações detalhadas;
 * - 7 d e 30 d: soma dos resumos diários em UTC, incluindo o dia atual.
 */
export async function getMonitorAvailability(
  db: Database,
  monitorId: string,
  now: number = Date.now(),
): Promise<MonitorAvailabilityDto> {
  const [dayRow] = await db
    .select({
      total: sql<number>`count(*)`,
      up: sql<number>`coalesce(sum(case when ${checks.status} = 'up' then 1 else 0 end), 0)`,
    })
    .from(checks)
    .where(
      and(
        eq(checks.monitorId, monitorId),
        gte(checks.checkedAt, now - DAY_MS),
        lte(checks.checkedAt, now),
      ),
    );

  const todayStart = startOfUtcDay(now);
  const todayKey = utcDayKey(now);
  const weekStartKey = utcDayKey(todayStart - 6 * DAY_MS);
  const monthStartKey = utcDayKey(todayStart - 29 * DAY_MS);

  const [day, week, month] = [
    availabilityRatio(Number(dayRow?.up ?? 0), Number(dayRow?.total ?? 0)),
    await summariesAvailability(db, monitorId, weekStartKey, todayKey),
    await summariesAvailability(db, monitorId, monthStartKey, todayKey),
  ];

  return { day, week, month };
}

async function series24h(
  db: Database,
  monitorId: string,
  now: number,
): Promise<MonitorSeriesPointDto[]> {
  const lastBucket = bucket24hStart(now);
  const firstBucket = lastBucket - (SERIES_24H_POINTS - 1) * HALF_HOUR_MS;

  const rows = await db
    .select({ checkedAt: checks.checkedAt, responseTimeMs: checks.responseTimeMs })
    .from(checks)
    .where(
      and(
        eq(checks.monitorId, monitorId),
        gte(checks.checkedAt, firstBucket),
        lte(checks.checkedAt, now),
        isNotNull(checks.responseTimeMs),
      ),
    );

  const buckets = Array.from({ length: SERIES_24H_POINTS }, (_, index) => ({
    at: firstBucket + index * HALF_HOUR_MS,
    sum: 0,
    count: 0,
  }));

  for (const row of rows) {
    if (row.responseTimeMs === null) {
      continue;
    }
    const index = Math.floor((row.checkedAt - firstBucket) / HALF_HOUR_MS);
    const bucket = buckets[index];
    if (bucket) {
      bucket.sum += row.responseTimeMs;
      bucket.count += 1;
    }
  }

  return buckets.map((bucket) => ({
    at: bucket.at,
    avgResponseTimeMs: bucket.count > 0 ? Math.round(bucket.sum / bucket.count) : null,
  }));
}

async function seriesDaily(
  db: Database,
  monitorId: string,
  days: number,
  now: number,
): Promise<MonitorSeriesPointDto[]> {
  const todayStart = startOfUtcDay(now);
  const firstDayStart = todayStart - (days - 1) * DAY_MS;
  const firstDayKey = utcDayKey(firstDayStart);
  const lastDayKey = utcDayKey(todayStart);

  const rows = await db
    .select({
      day: dailySummaries.day,
      responseTimeSumMs: dailySummaries.responseTimeSumMs,
      responseTimeCount: dailySummaries.responseTimeCount,
    })
    .from(dailySummaries)
    .where(
      and(
        eq(dailySummaries.monitorId, monitorId),
        gte(dailySummaries.day, firstDayKey),
        lte(dailySummaries.day, lastDayKey),
      ),
    );

  const byDay = new Map(rows.map((row) => [row.day, row]));

  return Array.from({ length: days }, (_, index) => {
    const at = firstDayStart + index * DAY_MS;
    const row = byDay.get(utcDayKey(at));
    return {
      at,
      avgResponseTimeMs:
        row && row.responseTimeCount > 0
          ? Math.round(row.responseTimeSumMs / row.responseTimeCount)
          : null,
    };
  });
}

/** Série de tempo de resposta: 48 blocos de 30 min (24 h) ou médias diárias (7 d / 30 d). */
export async function getMonitorSeries(
  db: Database,
  monitorId: string,
  range: MonitorRange,
  now: number = Date.now(),
): Promise<MonitorSeriesDto> {
  if (range === "24h") {
    return { range, points: await series24h(db, monitorId, now) };
  }

  const days = range === "7d" ? 7 : 30;
  return { range, points: await seriesDaily(db, monitorId, days, now) };
}
