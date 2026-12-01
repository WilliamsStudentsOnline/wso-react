export const errorCode = (e: unknown) =>
  e ? (e as { errorCode?: number }).errorCode : undefined;

export const isForbidden = (e: unknown) => {
  const err = (e || {}) as { errorCode?: number; status?: number };
  return [err.errorCode, err.status].some((c) => c === 403 || c === 1330);
};
