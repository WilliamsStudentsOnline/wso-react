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

// survey summary phrase per rating 1-7
export const RATING_WORDS: Record<string, string[]> = {
  courseWorkload: [
    "very easy",
    "easy",
    "somewhat easy",
    "normal",
    "somewhat hard",
    "hard",
    "very hard",
  ],
  courseStimulating: [
    "very boring",
    "boring",
    "somewhat boring",
    "normal",
    "somewhat stimulating",
    "stimulating",
    "very stimulating",
  ],
  approachability: [
    "very unapproachable",
    "unapproachable",
    "somewhat unapproachable",
    "somewhat approachable",
    "moderately approachable",
    "approachable",
    "very approachable",
  ],
  leadLecture: [
    "very ineffective",
    "ineffective",
    "somewhat ineffective",
    "somewhat effective",
    "moderately effective",
    "effective",
    "very effective",
  ],
  promoteDiscussion: [
    "very ineffective",
    "ineffective",
    "somewhat ineffective",
    "somewhat effective",
    "moderately effective",
    "effective",
    "very effective",
  ],
  outsideHelpfulness: [
    "very unhelpful",
    "unhelpful",
    "somewhat unhelpful",
    "somewhat helpful",
    "moderately helpful",
    "helpful",
    "very helpful",
  ],
  mentalHealthSupport: [
    "very ineffective",
    "ineffective",
    "somewhat ineffective",
    "somewhat effective",
    "moderately effective",
    "effective",
    "very effective",
  ],
};

export const ratingWord = (key: string, value: number) =>
  (RATING_WORDS[key] || [])[Math.round(value) - 1] || "";
