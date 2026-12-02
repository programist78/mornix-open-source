import { ROUTES, RouteType } from "@/const/routes";
import { UserInfoType } from "@/api/getUserInfo";
import { UserType } from "@/types/shared";
import { useRevenueCatStore } from "@/store/useRevenueCatStore";
import { useUserStore } from "@/store/useUserStore";

type Args = {
  userData: UserType | null;
  userInfo?: UserInfoType | null;
  isOnboardingComplete?: boolean;
};

const getInitialRedirectUrl = ({
  userData,
  userInfo = null,
  isOnboardingComplete = false,
}: Args): RouteType => {
  const hasActiveSubscription = useRevenueCatStore.getState().subscriptions.length > 0;
  const hasManualSubscription = useUserStore.getState().user?.isManualSubscription === true;
  const onboardingComplete =
    isOnboardingComplete ||
    userData?.isOnboardingCompleted === true ||
    Boolean(userInfo);

  if (!userData) {
    return ROUTES.getStarted;
  }

  if (!onboardingComplete) {
    return ROUTES.getStarted;
  }

  if (hasManualSubscription || hasActiveSubscription) {
    return ROUTES.home;
  }

  return ROUTES.onboardingPaywall;
};

export default getInitialRedirectUrl;
