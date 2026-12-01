import { useAppSelector } from "../../../lib/store";
import { getAPIToken } from "../../../lib/authSlice";
import { containsOneOfScopes, scopes } from "../../../lib/general";

export const NO_FACTRAK = "Factrak access required";
export const NOT_STARTED = "You can't review this course yet";
export const COMMENT_MIN = 100;
export const REVIEWS_PAGE = 20;

const FACTRAK_SCOPES = {
  limited: [
    scopes.ScopeFactrakLimited,
    scopes.ScopeFactrakFull,
    scopes.ScopeFactrakAdmin,
  ],
  full: [scopes.ScopeFactrakFull, scopes.ScopeFactrakAdmin],
};

export const useFactrakAccess = (
  level: keyof typeof FACTRAK_SCOPES = "limited"
) => {
  const token = useAppSelector(getAPIToken);
  return containsOneOfScopes(token, FACTRAK_SCOPES[level]);
};
