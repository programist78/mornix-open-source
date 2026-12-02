import AlarmStepScreen from "@/components/onboarding/AlarmStepScreen";
import { ONBOARDING_STEPS } from "@/const/onboarding/flow";

const groupedSteps = ONBOARDING_STEPS.filter(
  (step) => step.groupId === "state-group-final"
);

export default function StateGroupFinalScreen() {
  return <AlarmStepScreen groupId="state-group-final" groupedSteps={groupedSteps} />;
}
