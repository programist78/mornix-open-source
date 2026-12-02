import { useEffect, useMemo, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import DatePicker from "react-native-date-picker";
import Text from "@/components/Text";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { OnboardingAnswer, OnboardingStep } from "@/types/onboarding";

export const IDEAL_WAKE_STEP_ID = "step-5472080595203593336";
export const USUAL_WAKE_STEP_ID = "step-5472080595203593335";
export const FIRST_WAYK_TIME_STEP_ID = "step-5472080595203593343";

type OnboardingAnswerValue = OnboardingAnswer["value"];

export function TimePickerStep({ step }: { step: OnboardingStep }) {
  const { width } = useWindowDimensions();
  const data = useOnboardingStore((state) => state.data);
  const answerStep = useOnboardingStore((state) => state.answerStep);
  const existingValue = data.answers[step.id]?.value;
  const idealWakeValue = data.answers[IDEAL_WAKE_STEP_ID]?.value;
  const initialTime = useMemo(
    () => getInitialTimeForStep(step.id, existingValue, idealWakeValue),
    [existingValue, idealWakeValue, step.id]
  );
  const [pickedTime, setPickedTime] = useState(initialTime);
  const formattedTime = formatClockTime(pickedTime);
  const pickerWidth = Math.min(360, Math.max(280, width - 96));

  useEffect(() => {
    setPickedTime(initialTime);

    if (!data.answers[step.id]) {
      answerStep(step.id, formatClockTime(initialTime), "time", formatClockTime(initialTime));
    }
  }, [answerStep, data.answers, initialTime, step.id]);

  const handleTimeChange = (nextTime?: Date) => {
    if (!nextTime) return;

    setPickedTime(nextTime);
    const label = formatClockTime(nextTime);
    answerStep(step.id, label, "time", label);
  };

  return (
    <View style={styles.pickerWrap}>
      <Text style={styles.bigTime}>{formattedTime}</Text>
      <View style={styles.systemPickerShell}>
        <DatePicker
          date={pickedTime}
          mode="time"
          onDateChange={handleTimeChange}
          theme="light"
          locale="en"
          dividerColor={ONBOARDING_THEME.accentSoft}
          minuteInterval={1}
          style={[styles.systemPicker, { width: pickerWidth }]}
        />
      </View>
    </View>
  );
}

function getInitialTimeForStep(
  stepId: string,
  existingValue?: OnboardingAnswerValue,
  idealWakeValue?: OnboardingAnswerValue
) {
  const existingTime = parseClockTime(existingValue);
  if (existingTime) return existingTime;

  if (stepId === USUAL_WAKE_STEP_ID) {
    const idealWakeTime = parseClockTime(idealWakeValue);
    return addMinutes(idealWakeTime ?? createTimeValue(6, 0), 30);
  }

  if (stepId === FIRST_WAYK_TIME_STEP_ID) {
    return parseClockTime(idealWakeValue) ?? createTimeValue(6, 0);
  }

  return createTimeValue(6, 0);
}

export function parseClockTime(value?: OnboardingAnswerValue) {
  if (typeof value !== "string") return undefined;

  const match = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (!match) return undefined;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return undefined;

  return createTimeValue(hours, minutes);
}

export function addMinutes(value: Date, minutes: number) {
  const nextValue = new Date(value);
  nextValue.setMinutes(nextValue.getMinutes() + minutes);
  return nextValue;
}

export function createTimeValue(hours: number, minutes: number) {
  const value = new Date();
  value.setHours(hours, minutes, 0, 0);
  return value;
}

export function formatClockTime(value: Date) {
  const hours = value.getHours().toString().padStart(2, "0");
  const minutes = value.getMinutes().toString().padStart(2, "0");
  return `${hours}:${minutes}`;
}

function formatDisplayTime(value: Date) {
  const hours = value.getHours();
  const minutes = value.getMinutes().toString().padStart(2, "0");
  const hour12 = hours % 12 || 12;
  const period = hours >= 12 ? "PM" : "AM";
  return `${hour12}:${minutes} ${period}`;
}

export function getFirstWaykTimeLabel(
  existingValue?: OnboardingAnswerValue,
  idealWakeValue?: OnboardingAnswerValue
) {
  return formatDisplayTime(
    parseClockTime(existingValue) ??
      parseClockTime(idealWakeValue) ??
      createTimeValue(6, 0)
  );
}

export function getMinutesSinceMidnight(value: Date) {
  return value.getHours() * 60 + value.getMinutes();
}

const styles = StyleSheet.create({
  pickerWrap: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 390,
    gap: 22,
    paddingTop: 28,
  },
  bigTime: {
    color: ONBOARDING_THEME.text,
    fontSize: 58,
    lineHeight: 66,
    fontWeight: "700",
  },
  systemPickerShell: {
    width: "100%",
    minHeight: 210,
    alignItems: "center",
    justifyContent: "center",
  },
  systemPicker: {
    height: 220,
  },
});
