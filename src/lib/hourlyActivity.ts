import type { ActivityCard } from "./api";

/** Recorded minutes by category and local clock hour. Overlapping records are additive. */
export function hourlyActivity(day: string, cards: ActivityCard[]) {
  const [year, month, date] = day.split("-").map(Number);
  const edges = Array.from({ length: 25 }, (_, hour) => new Date(year, month - 1, date, hour).getTime());
  const hours = Array.from({ length: 24 }, () => ({
    minutes: 0,
    categories: new Map<string, number>(),
    activityIds: new Set<number>(),
  }));

  for (const card of cards) {
    const start = Date.parse(card.displayStartTime ?? card.startTime ?? "");
    const end = Date.parse(card.displayEndTime ?? card.endTime ?? "");
    const stop = end > start ? end : start + card.durationMinutes * 60_000;
    if (!Number.isFinite(start) || !(stop > start)) continue;

    const category = card.category || "其他";
    for (let hour = 0; hour < hours.length; hour++) {
      const minutes = (Math.min(stop, edges[hour + 1]) - Math.max(start, edges[hour])) / 60_000;
      if (!(minutes > 0)) continue;
      const bucket = hours[hour];
      bucket.minutes += minutes;
      bucket.categories.set(category, (bucket.categories.get(category) ?? 0) + minutes);
      bucket.activityIds.add(card.id);
    }
  }

  return hours;
}
