import type { AlarmInsights } from '../../generated/graphql';

type AlarmStatistic = {
    wakeTimeMinutes: number;
    responseSeconds: number;
    mission: string;
    sound: string;
};

function incrementCount(counts: Map<string, number>, value: string) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
}

function mostFrequent(counts: ReadonlyMap<string, number>) {
    let topValue = '';
    let topCount = -1;

    // Map iteration preserves the input ordering for equally frequent values.
    for (const [value, count] of counts) {
        if (count > topCount) {
            topValue = value;
            topCount = count;
        }
    }

    return topValue;
}

export function summarizeAlarmInsights(
    statistics: readonly AlarmStatistic[]
): AlarmInsights | null {
    if (!statistics.length) return null;

    let totalWakeMinutes = 0;
    let totalResponseSeconds = 0;
    const missionCounts = new Map<string, number>();
    const soundCounts = new Map<string, number>();

    for (const { wakeTimeMinutes, responseSeconds, mission, sound } of statistics) {
        totalWakeMinutes += wakeTimeMinutes;
        totalResponseSeconds += responseSeconds;
        incrementCount(missionCounts, mission);
        incrementCount(soundCounts, sound);
    }

    const avgWakeTimeMinutes = totalWakeMinutes / statistics.length;
    const totalDeviation = statistics.reduce(
        (sum, { wakeTimeMinutes }) => sum + Math.abs(wakeTimeMinutes - avgWakeTimeMinutes),
        0
    );
    const avgDeviation = totalDeviation / statistics.length;

    return {
        avgWakeTimeMinutes,
        avgResponseSeconds: totalResponseSeconds / statistics.length,
        favoriteMission: mostFrequent(missionCounts),
        favoringSound: mostFrequent(soundCounts),
        consistencyScore: statistics.length === 1
            ? 100
            : Math.max(0, Math.min(100, Math.round(100 - avgDeviation * 3))),
    };
}
