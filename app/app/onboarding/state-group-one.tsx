import AlarmStepScreen from "@/components/onboarding/AlarmStepScreen";
import { ONBOARDING_STEPS } from "@/const/onboarding/flow";

const groupedSteps = ONBOARDING_STEPS.filter(
  (step) => step.groupId === "state-group-one"
);

export default function StateGroupOneScreen() {
  return <AlarmStepScreen groupId="state-group-one" groupedSteps={groupedSteps} />;
}
