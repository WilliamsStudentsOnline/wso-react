import { useEffect, useRef, useState } from "react";

import { doUpdateSchedulerState } from "../../../actions/schedulerUtils";
import { getAuthReady, getCurrUser, getWSO } from "../../../lib/authSlice";
import { loadAddedKeys, saveAddedKeys } from "../../../lib/scheduler";
import { useAppDispatch, useAppSelector } from "../../../lib/store";
import { getAddedCourses } from "../../../selectors/course";
import {
  getCurrSubMenu,
  getOrientation,
  getTimeFormat,
} from "../../../selectors/schedulerUtils";

type SavedState = {
  added: string;
  twelveHour: boolean;
  horizontal: boolean;
  active: string;
};

const SAVE_DELAY_MS = 500;

// Server copy wins on load; a schedule that only exists in this browser is uploaded
export const useSchedulerSync = () => {
  const dispatch = useAppDispatch();
  const authReady = useAppSelector(getAuthReady);
  const user = useAppSelector(getCurrUser);
  const wso = useAppSelector(getWSO);
  const added = useAppSelector(getAddedCourses);
  const twelveHour = useAppSelector(getTimeFormat);
  const horizontal = useAppSelector(getOrientation);
  const active = useAppSelector(getCurrSubMenu);

  const [ready, setReady] = useState(false);
  const synced = useRef(false);
  const lastSaved = useRef("");

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setReady(true);
      return;
    }
    let cancelled = false;
    wso.coursesService
      .getSchedulerState()
      .then((res) => {
        const saved = res.data?.state as SavedState | undefined;
        if (saved) {
          saveAddedKeys(saved.added);
          dispatch(
            doUpdateSchedulerState({
              twelveHour: saved.twelveHour,
              horizontal: saved.horizontal,
              active: saved.active,
            })
          );
          lastSaved.current = JSON.stringify({
            added: saved.added,
            twelveHour: saved.twelveHour,
            horizontal: saved.horizontal,
            active: saved.active,
          });
        }
        synced.current = true;
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, user, wso, dispatch]);

  useEffect(() => {
    if (!ready || !synced.current) return undefined;
    const state: SavedState = {
      added: loadAddedKeys() ?? "",
      twelveHour,
      horizontal,
      active,
    };
    const body = JSON.stringify(state);
    if (body === lastSaved.current) return undefined;
    const timer = setTimeout(() => {
      wso.coursesService
        .putSchedulerState({ state })
        .then(() => {
          lastSaved.current = body;
        })
        .catch(() => {});
    }, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [ready, added, twelveHour, horizontal, active, wso]);

  return ready;
};
