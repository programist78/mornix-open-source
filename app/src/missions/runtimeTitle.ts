import { t } from "@/const/translations";
import type { MissionId } from "./mission.types";

export function getMissionRuntimeTitle(missionId: MissionId) {
  switch (missionId) {
    case "routine":
      return t("missionRoutineTitle");
    case "drink-water":
      return t("missionDrinkWaterTitle");
    case "stretch":
      return t("missionStretchTitle");
    case "wash-face":
      return t("missionWashFaceTitle");
    case "prepare-breakfast":
      return t("missionPrepareBreakfastTitle");
    case "push-ups":
      return t("missionPushUpsRuntimeTitle");
    case "math":
      return t("missionMathRuntimeTitle");
    case "wake-the-sun":
      return t("missionWakeTheSunRuntimeTitle");
    case "sky-photo":
      return t("missionSkyPhotoRuntimeTitle");
    case "make-bed":
      return t("missionMakeBedRuntimeTitle");
    case "bible":
      return t("missionBibleRuntimeTitle");
    case "affirmation":
      return t("missionAffirmationRuntimeTitle");
    case "object-hunt":
    default:
      return t("missionObjectHuntRuntimeTitle");
  }
}
