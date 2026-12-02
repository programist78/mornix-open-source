import AlarmStepScreen from "@/components/onboarding/AlarmStepScreen";
import { ONBOARDING_STEPS } from "@/const/onboarding/flow";

const groupedSteps = ONBOARDING_STEPS.filter(
  (step) => step.groupId === "continuous-group"
);

export default function ContinuousGroupScreen() {
  return <AlarmStepScreen groupId="continuous-group" groupedSteps={groupedSteps} />;
}
