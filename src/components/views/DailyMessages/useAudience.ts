import { useSearchParams } from "react-router";
import { useAppSelector } from "../../../lib/store";
import { getCurrUser } from "../../../lib/authSlice";
import { Filters, defaultAudience } from "./dailyMessagesData";

const AUDIENCES: Filters["audience"][] = [
  "all",
  "students",
  "faculty",
  "staff",
];

// ?audience= carries the choice across day, week and month
export const useAudience = () => {
  const [params, setParams] = useSearchParams();
  const currUser = useAppSelector(getCurrUser);
  const picked = AUDIENCES.find((a) => a === params.get("audience"));
  const audience = picked ?? defaultAudience(currUser?.type);
  const setAudience = (a: Filters["audience"]) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("audience", a);
        return next;
      },
      { replace: true }
    );
  const carry = (extra: Record<string, string> = {}) => {
    const q = new URLSearchParams(extra);
    if (picked) q.set("audience", picked);
    const s = q.toString();
    return s ? `?${s}` : "";
  };
  return { audience, setAudience, carry };
};
