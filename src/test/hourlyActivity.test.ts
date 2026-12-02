import { describe, expect, it } from "vitest";
import type { ActivityCard } from "@/lib/api";
import { hourlyActivity } from "@/lib/hourlyActivity";

const day = "2026-12-02";
const card = (overrides: Partial<ActivityCard>): ActivityCard => ({
  id: 1,
  category: "编程",
  title: "",
  summary: "",
  startTime: null,
  endTime: null,
  durationMinutes: 0,
  productivityScore: 0,
  appSites: [],
  distractions: [],
  ...overrides,
});

describe("hourly activity", () => {
  it("clips to the selected day, splits at hour boundaries and counts overlaps", () => {
    const hours = hourlyActivity(day, [
      card({ startTime: "2026-12-01T23:30:00", endTime: `${day}T01:12:00` }),
      card({ id: 2, category: "学习", startTime: `${day}T00:48:00`, endTime: `${day}T01:03:00` }),
    ]);

    expect(hours[0].minutes).toBe(72);
    expect([...hours[0].categories]).toEqual([["编程", 60], ["学习", 12]]);
    expect([...hours[1].activityIds]).toEqual([1, 2]);
    expect(hours[1].minutes).toBe(15);
    expect(hours[2].minutes).toBe(0);
  });

  it("uses the clipped display interval and supports older records with duration only", () => {
    const hours = hourlyActivity(day, [
      card({
        startTime: `${day}T08:00:00`,
        endTime: `${day}T12:00:00`,
        displayStartTime: `${day}T09:45:00`,
        displayEndTime: `${day}T10:10:00`,
      }),
      card({ id: 2, startTime: `${day}T23:30:00`, durationMinutes: 120 }),
      card({ id: 3, startTime: "invalid", durationMinutes: 30 }),
    ]);

    expect(hours[8].minutes).toBe(0);
    expect(hours[9].minutes).toBe(15);
    expect(hours[10].minutes).toBe(10);
    expect(hours[23].minutes).toBe(30);
    expect(hours.reduce((sum, hour) => sum + hour.minutes, 0)).toBe(55);
  });
});
