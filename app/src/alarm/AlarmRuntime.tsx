import { useGlobalSearchParams, usePathname, useRouter } from "expo-router";
import * as Notifications from "expo-notifications";
import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";
import defineNotifications from "@/libs/notifications";
import { AlarmStore } from "./alarmStore";
import { recoverNextAlarmOnAppStart } from "./recoverAlarms";
import { AlarmScheduler } from "./scheduler/alarmScheduler";
import { getActiveMissionSession } from "../missions/sessionStore";

const ACTIVE_ALARM_LOOKBACK_MS = 60 * 1000;
const ALARM_ROUTE_DEDUPE_MS = 5000;
const PENDING_ALARMKIT_ACTION_POLL_ATTEMPTS = 12;
const PENDING_ALARMKIT_ACTION_POLL_INTERVAL_MS = 500;
const FOREGROUND_PENDING_ALARMKIT_ACTION_POLL_INTERVAL_MS = 1000;

type OpenRingingScreenOptions = {
  autoStartMission?: boolean;
  source?: string;
  alarmKitAction?: string;
};

function getAlarmIdFromNotification(
  notification: Notifications.Notification
): string | null {
  const alarmId = notification.request.content.data?.alarmId;

  return typeof alarmId === "string" ? alarmId : null;
}

export function AlarmRuntime({
  onStartupResolved,
}: {
  onStartupResolved?: (didOpenAlarm: boolean) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useGlobalSearchParams<{
    alarmId?: string | string[];
    autoStartMission?: string | string[];
    source?: string | string[];
  }>();
  const lastAlarmRouteRef = useRef<{
    alarmId: string;
    openedAtMs: number;
  } | null>(null);
  const pendingAlarmKitActionPollRunRef = useRef(0);
  const pendingAlarmKitActionOpenRef = useRef<Promise<boolean> | null>(null);
  const currentRouteRef = useRef<{
    pathname: string;
    alarmId?: string;
    isAlarmKitMissionRoute: boolean;
  }>({
    pathname,
    alarmId: normalizeRouteAlarmId(params.alarmId),
    isAlarmKitMissionRoute:
      normalizeRouteParam(params.autoStartMission) === "1" &&
      normalizeRouteParam(params.source) === "alarmkit",
  });

  const activeRouteAlarmId = normalizeRouteAlarmId(params.alarmId);
  const isAlarmKitMissionRoute =
    normalizeRouteParam(params.autoStartMission) === "1" &&
    normalizeRouteParam(params.source) === "alarmkit";

  useEffect(() => {
    currentRouteRef.current = {
      pathname,
      alarmId: activeRouteAlarmId,
      isAlarmKitMissionRoute,
    };
  }, [activeRouteAlarmId, isAlarmKitMissionRoute, pathname]);

  const openRingingScreen = useCallback(
    (alarmId: string, options: OpenRingingScreenOptions = {}) => {
      const nowMs = Date.now();
      const lastRoute = lastAlarmRouteRef.current;
      const currentRoute = currentRouteRef.current;
      const isAlreadyOnAlarmRoute =
        currentRoute.pathname === "/alarm-ringing" &&
        currentRoute.alarmId === alarmId;
      const isDuplicateRecentRoute =
        lastRoute?.alarmId === alarmId &&
        nowMs - lastRoute.openedAtMs < ALARM_ROUTE_DEDUPE_MS;
      const routeParams = {
        alarmId,
        ...(options.autoStartMission
          ? {
              autoStartMission: "1",
              source: options.source,
              alarmKitAction: options.alarmKitAction,
            }
          : {}),
      };

      if (
        options.autoStartMission &&
        (isAlreadyOnAlarmRoute || isDuplicateRecentRoute)
      ) {
        router.replace({
          pathname: "/alarm-ringing",
          params: routeParams,
        } as never);
        return;
      }

      if (isAlreadyOnAlarmRoute || isDuplicateRecentRoute) {
        return;
      }

      lastAlarmRouteRef.current = {
        alarmId,
        openedAtMs: nowMs,
      };

      router.push({
        pathname: "/alarm-ringing",
        params: routeParams,
      } as never);
    },
    [router]
  );

  const openDueAlarmIfNeeded = useCallback(async () => {
    const nextAlarm = await AlarmStore.getNextEnabledAlarm();

    if (!nextAlarm?.nextFireDateISO) return false;

    const fireMs = new Date(nextAlarm.nextFireDateISO).getTime();
    const nowMs = Date.now();
    const isDue = fireMs <= nowMs;
    const isFresh = nowMs - fireMs <= ACTIVE_ALARM_LOOKBACK_MS;

    if (isDue && isFresh) {
      openRingingScreen(nextAlarm.id);
      return true;
    }

    return false;
  }, [openRingingScreen]);

  const openPendingAlarmKitActionIfNeeded = useCallback(() => {
    const currentOpen = pendingAlarmKitActionOpenRef.current;
    if (currentOpen) return currentOpen;

    const nextOpen = (async () => {
      const pendingAction = await AlarmScheduler.consumePendingAction();

      if (!pendingAction) return false;

      console.info("[AlarmRuntime] AlarmKit action consumed", pendingAction);

      const activeSession = await getActiveMissionSession();
      const currentRoute = currentRouteRef.current;
      const isAlreadyShowingActiveMission =
        currentRoute.pathname === "/alarm-ringing" &&
        currentRoute.alarmId === pendingAction.alarmId &&
        (currentRoute.isAlarmKitMissionRoute ||
          (activeSession?.alarmId === pendingAction.alarmId &&
            !activeSession.completed));

      if (isAlreadyShowingActiveMission) {
        console.info(
          "[AlarmRuntime] Active mission already open; AlarmKit navigation skipped",
          { alarmId: pendingAction.alarmId }
        );
        return true;
      }

      openRingingScreen(pendingAction.alarmId, {
        autoStartMission: true,
        source: "alarmkit",
        alarmKitAction: pendingAction.action,
      });
      return true;
    })();

    pendingAlarmKitActionOpenRef.current = nextOpen;
    const clearCurrentOpen = () => {
      if (pendingAlarmKitActionOpenRef.current === nextOpen) {
        pendingAlarmKitActionOpenRef.current = null;
      }
    };
    nextOpen.then(clearCurrentOpen, clearCurrentOpen);

    return nextOpen;
  }, [openRingingScreen]);

  const openPendingAlarmKitActionWithRetry = useCallback(() => {
    const runId = pendingAlarmKitActionPollRunRef.current + 1;
    pendingAlarmKitActionPollRunRef.current = runId;

    const poll = (attempt: number) => {
      openPendingAlarmKitActionIfNeeded()
        .then((didOpen) => {
          if (
            didOpen ||
            pendingAlarmKitActionPollRunRef.current !== runId ||
            attempt >= PENDING_ALARMKIT_ACTION_POLL_ATTEMPTS - 1
          ) {
            return;
          }

          setTimeout(() => {
            if (pendingAlarmKitActionPollRunRef.current === runId) {
              poll(attempt + 1);
            }
          }, PENDING_ALARMKIT_ACTION_POLL_INTERVAL_MS);
        })
        .catch((error) => {
          console.warn("Failed to open pending AlarmKit action", error);
        });
    };

    poll(0);
  }, [openPendingAlarmKitActionIfNeeded]);

  const openAlarmOnActivation = useCallback(async () => {
    const didOpenPendingAction = await openPendingAlarmKitActionIfNeeded();

    if (didOpenPendingAction) return true;

    const didOpenDueAlarm = await openDueAlarmIfNeeded();
    openPendingAlarmKitActionWithRetry();
    return didOpenDueAlarm;
  }, [
    openDueAlarmIfNeeded,
    openPendingAlarmKitActionIfNeeded,
    openPendingAlarmKitActionWithRetry,
  ]);

  useEffect(() => {
    defineNotifications();

    recoverNextAlarmOnAppStart().catch((error) => {
      console.warn("Failed to recover next alarm", error);
    });

    openAlarmOnActivation()
      .then((didOpenAlarm) => {
        onStartupResolved?.(didOpenAlarm);
      })
      .catch((error) => {
        console.warn("Failed to open alarm on app start", error);
        onStartupResolved?.(false);
      });
  }, [onStartupResolved, openAlarmOnActivation]);

  useEffect(() => {
    return () => {
      pendingAlarmKitActionPollRunRef.current += 1;
    };
  }, []);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;

    const clearPoll = () => {
      if (!interval) return;
      clearInterval(interval);
      interval = null;
    };

    const pollPendingAction = () => {
      if (AppState.currentState !== "active") return;

      openPendingAlarmKitActionIfNeeded().catch((error) => {
        console.warn("Failed to poll pending AlarmKit action", error);
      });
    };

    const startPoll = () => {
      if (interval) return;

      pollPendingAction();
      interval = setInterval(
        pollPendingAction,
        FOREGROUND_PENDING_ALARMKIT_ACTION_POLL_INTERVAL_MS
      );
    };

    if (AppState.currentState === "active") {
      startPoll();
    }

    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        startPoll();
        return;
      }

      clearPoll();
    });

    return () => {
      subscription.remove();
      clearPoll();
    };
  }, [openPendingAlarmKitActionIfNeeded]);

  useEffect(() => {
    const initialResponse = Notifications.getLastNotificationResponse();
    const initialAlarmId = initialResponse
      ? getAlarmIdFromNotification(initialResponse.notification)
      : null;

    if (initialAlarmId) {
      openRingingScreen(initialAlarmId);
    }

    const receivedSubscription =
      Notifications.addNotificationReceivedListener((notification) => {
        const alarmId = getAlarmIdFromNotification(notification);

        if (alarmId) {
          openRingingScreen(alarmId);
        }
      });

    const responseSubscription =
      Notifications.addNotificationResponseReceivedListener((response) => {
        const alarmId = getAlarmIdFromNotification(response.notification);

        if (alarmId) {
          openRingingScreen(alarmId);
        }
      });

    return () => {
      receivedSubscription.remove();
      responseSubscription.remove();
    };
  }, [openRingingScreen]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState !== "active") return;

      console.info("[AlarmRuntime] App active; checking AlarmKit action");

      AlarmScheduler.syncForegroundState().catch((error) => {
        console.warn("Failed to sync alarm foreground state after app became active", error);
      });

      openAlarmOnActivation().catch((error) => {
        console.warn("Failed to open alarm after app became active", error);
      });
    });

    return () => {
      subscription.remove();
      AlarmScheduler.syncForegroundState().catch((error) => {
        console.warn("Failed to sync alarm foreground state during cleanup", error);
      });
    };
  }, [openAlarmOnActivation]);

  return null;
}

function normalizeRouteAlarmId(alarmId: string | string[] | undefined) {
  if (Array.isArray(alarmId)) {
    return alarmId[0];
  }

  return alarmId;
}

function normalizeRouteParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}
