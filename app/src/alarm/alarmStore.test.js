import { beforeEach, describe, expect, mock, test } from "bun:test";

let value = null;
let writeError;
mock.module("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async () => value,
    setItem: async (_key, nextValue) => {
      if (writeError) {
        const error = writeError;
        writeError = undefined;
        throw error;
      }
      value = nextValue;
    },
  },
}));

const { AlarmStore } = await import("./alarmStore");
const timestamp = "2026-04-04T06:00:00.000Z";
const alarm = (id, fields = {}) => ({
  id,
  enabled: true,
  hour: 6,
  minute: 0,
  repeatDays: [],
  soundName: "CLASSIC",
  nextFireDateISO: timestamp,
  createdAtISO: timestamp,
  updatedAtISO: timestamp,
  ...fields,
});

beforeEach(() => {
  value = null;
  writeError = undefined;
});

describe("alarm storage", () => {
  test("keeps independent alarms when saves overlap", async () => {
    await Promise.all([AlarmStore.upsert(alarm("first")), AlarmStore.upsert(alarm("second"))]);
    expect((await AlarmStore.getAll()).map(({ id }) => id)).toEqual(["first", "second"]);
  });

  test("migrates older alarms without dropping a concurrent save", async () => {
    value = JSON.stringify([{
      id: "legacy",
      enabled: true,
      targetWakeTimeHours: 6,
      targetWakeTimeMinutes: 0,
      wakeDays: ["MONDAY"],
      sound: "CLASSIC",
      nextTriggerAtUtc: timestamp,
      createdAt: timestamp,
      updatedAt: timestamp,
    }]);

    const [existing] = await Promise.all([AlarmStore.getAll(), AlarmStore.upsert(alarm("new"))]);
    expect(existing[0]).toMatchObject({ id: "legacy", repeatDays: [1], type: "SCHEDULED" });
    expect((await AlarmStore.getAll()).map(({ id }) => id)).toEqual(["legacy", "new"]);
  });

  test("continues processing writes after an I/O failure", async () => {
    writeError = new Error("Temporary storage failure");
    const failed = AlarmStore.upsert(alarm("failed"));
    const succeeding = AlarmStore.upsert(alarm("saved"));

    await expect(failed).rejects.toThrow("Temporary storage failure");
    await succeeding;
    expect((await AlarmStore.getAll()).map(({ id }) => id)).toEqual(["saved"]);
  });

  test("selects the earliest valid enabled alarm", async () => {
    await Promise.all([
      AlarmStore.upsert(alarm("invalid", { nextFireDateISO: "invalid" })),
      AlarmStore.upsert(alarm("disabled", { enabled: false })),
      AlarmStore.upsert(alarm("later", { nextFireDateISO: "2026-04-05T06:00:00.000Z" })),
      AlarmStore.upsert(alarm("first")),
    ]);
    expect((await AlarmStore.getNextEnabledAlarm())?.id).toBe("first");
  });
});
