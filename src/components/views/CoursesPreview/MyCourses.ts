import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  CoursesAddMyCourseRequest,
  CoursesMyCourseResponse,
  CoursesUpdateMyCourseRequest,
} from "wso-api-client/lib/services/types";
import { getWSO } from "../../../lib/authSlice";
import { errorCode, isForbidden } from "./apiErrors";

export type MyCourse = CoursesMyCourseResponse;

export type MyTerm = { strm: number; label: string };
export const termOf = (e: MyCourse): MyTerm | undefined =>
  e.term && e.term.strm ? (e.term as MyTerm) : undefined;

const REVIEWED = 2800;

const REVIEWED_NOTE =
  "You reviewed this course. Delete the review to remove it.";

const errorText = (e: unknown, fallback: string) => {
  if (errorCode(e) === REVIEWED) return REVIEWED_NOTE;
  if (isForbidden(e))
    return "You don't have permission to change your courses.";
  return fallback;
};

const sortEntries = (list: MyCourse[]) =>
  list
    .map((e, i) => ({ e, i }))
    .sort((a, b) => {
      const sa = termOf(a.e);
      const sb = termOf(b.e);
      if (sa && sb) return sb.strm - sa.strm || a.i - b.i;
      if (sa) return -1;
      if (sb) return 1;
      return a.i - b.i;
    })
    .map((x) => x.e);

type MyCoursesApi = {
  loaded: boolean;
  failed: boolean;
  entries: MyCourse[];
  find: (crseID: string, strm?: number) => MyCourse | undefined;
  bySection: (strm: number, classNbr: number) => MyCourse | undefined;
  add: (req: CoursesAddMyCourseRequest) => Promise<string | null>;
  update: (
    id: number,
    body: CoursesUpdateMyCourseRequest
  ) => Promise<string | null>;
  removeSection: (id: number, classNbr: number) => Promise<string | null>;
  remove: (id: number) => Promise<string | null>;
  refresh: () => Promise<void>;
  reviewsStamp: number;
  focusReview: number | null;
  showReview: (id: number | null) => void;
};

const offline = async () => "Your courses aren't available.";
export const MyCoursesContext = createContext<MyCoursesApi>({
  loaded: false,
  failed: false,
  entries: [],
  find: () => undefined,
  bySection: () => undefined,
  add: offline,
  update: offline,
  removeSection: offline,
  remove: offline,
  refresh: async () => undefined,
  reviewsStamp: 0,
  focusReview: null,
  showReview: () => undefined,
});

export const useMyCourses = () => useContext(MyCoursesContext);

export const useMyCoursesState = (
  wso: ReturnType<typeof getWSO>
): MyCoursesApi => {
  const [entries, setEntries] = useState<MyCourse[]>([]);
  const [reviewsStamp, setReviewsStamp] = useState(0);
  const [focusReview, setFocusReview] = useState<number | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">(
    "loading"
  );

  useEffect(() => {
    let live = true;
    wso.coursesService
      .listMyCourses()
      .then((res) => {
        if (!live) return;
        setEntries(sortEntries(res.data || []));
        setStatus("ready");
      })
      .catch(() => live && setStatus("failed"));
    return () => {
      live = false;
    };
  }, [wso]);

  return useMemo(() => {
    const byTerm = new Map<string, MyCourse>();
    const someday = new Map<string, MyCourse>();
    const bySectionNbr = new Map<string, MyCourse>();
    entries.forEach((e) => {
      const t = termOf(e);
      if (e.crseID) {
        if (t) byTerm.set(`${e.crseID}:${t.strm}`, e);
        else someday.set(e.crseID, e);
      }
      (e.sections || []).forEach((s) => {
        if (t && s.classNbr) bySectionNbr.set(`${t.strm}:${s.classNbr}`, e);
      });
    });

    const put = (entry?: MyCourse) => {
      if (!entry) return;
      setEntries((prev) =>
        sortEntries(
          prev.some((e) => e.id === entry.id)
            ? prev.map((e) => (e.id === entry.id ? entry : e))
            : [...prev, entry]
        )
      );
    };
    const write = async (
      run: () => Promise<{ data?: MyCourse }>,
      fallback: string
    ) => {
      try {
        put((await run()).data);
        return null;
      } catch (e) {
        return errorText(e, fallback);
      }
    };
    const svc = wso.coursesService;
    const refresh = async () => {
      const res = await svc.listMyCourses().catch(() => null);
      if (res) setEntries(sortEntries(res.data || []));
      setReviewsStamp((n) => n + 1);
    };

    return {
      loaded: status !== "loading",
      failed: status === "failed",
      entries,
      find: (crseID, strm) =>
        strm ? byTerm.get(`${crseID}:${strm}`) : someday.get(crseID),
      bySection: (strm, classNbr) => bySectionNbr.get(`${strm}:${classNbr}`),
      add: (req) =>
        write(() => svc.addMyCourse(req), "Couldn't add the course."),
      update: (id, body) =>
        write(
          () => svc.updateMyCourse(id, body),
          "Couldn't update the course."
        ),
      removeSection: async (id, classNbr) => {
        let left: MyCourse | undefined;
        try {
          left = (await svc.removeMyCourseSection(id, classNbr)).data;
        } catch (e) {
          return errorText(e, "Couldn't remove the section.");
        }
        if (left && (left.sections || []).length === 0 && !left.hasReview) {
          const deleted = await svc.deleteMyCourse(id).then(
            () => true,
            () => false
          );
          if (deleted) {
            setEntries((prev) => prev.filter((e) => e.id !== id));
            return null;
          }
        }
        put(left);
        return null;
      },
      remove: async (id) => {
        try {
          await svc.deleteMyCourse(id);
          setEntries((prev) => prev.filter((e) => e.id !== id));
          return null;
        } catch (e) {
          return errorText(e, "Couldn't remove the course.");
        }
      },
      refresh,
      reviewsStamp,
      focusReview,
      showReview: setFocusReview,
    };
  }, [entries, status, wso, reviewsStamp, focusReview]);
};
