import { COMMENT_MIN, NOT_STARTED } from "./reviewUtils";

const ERRORS: Record<number, string> = {
  1532: `Comments must be at least ${COMMENT_MIN} characters.`,
  1534: "We couldn't find that professor.",
  1537: "You've already reviewed this professor for this course.",
  1540: NOT_STARTED,
  1541: "That section doesn't exist.",
  1542: "That professor didn't teach that section.",
};

export const errorCode = (e: unknown) =>
  e ? (e as { errorCode?: number }).errorCode : undefined;

export const isForbidden = (e: unknown) => {
  const err = (e || {}) as { errorCode?: number; status?: number };
  return [err.errorCode, err.status].some((c) => c === 403 || c === 1330);
};

export const apiErrorText = (e: unknown, fallback: string) => {
  const err = (e || {}) as { errorCode?: number; message?: string };
  if (err.errorCode && ERRORS[err.errorCode]) return ERRORS[err.errorCode];
  return err.message || fallback;
};
