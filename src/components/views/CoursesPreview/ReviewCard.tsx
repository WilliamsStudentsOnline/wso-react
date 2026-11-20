import React, { ReactNode, useState } from "react";
import { Link } from "react-router";
import { ModelsFactrakSurvey } from "wso-api-client/lib/services/types";
import { useAppSelector } from "../../../lib/store";
import { getCurrUser, getWSO } from "../../../lib/authSlice";
import Tooltip from "./Tooltip";
import { errorCode } from "./apiErrors";

const answer = (value: boolean | undefined | null, yes: string, no: string) => {
  if (value === undefined || value === null) return null;
  return (
    <span className={value ? undefined : "cp-verdict--no"}>
      <span aria-hidden="true">{value ? "✓" : "✗"}</span> {value ? yes : no}
    </span>
  );
};

const RECOMMEND: [string, string] = ["Would recommend", "Wouldn't recommend"];
const AGAIN: [string, string] = [
  "Would take this professor again",
  "Wouldn't take this professor again",
];

const FLAG_ALREADY_OPEN = 2407;

export const FlagButton = ({
  surveyID,
  flagged = false,
}: {
  surveyID?: number;
  flagged?: boolean;
}) => {
  const wso = useAppSelector(getWSO);
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">(
    flagged ? "done" : "idle"
  );
  if (!surveyID) return null;
  if (state === "done") {
    return (
      <Tooltip text="Flagged for moderator attention" focusable={false}>
        <span className="cp-review-flagged" role="img" aria-label="Flagged">
          ❗
        </span>
      </Tooltip>
    );
  }
  const flag = async () => {
    setState("busy");
    try {
      await wso.factrakService.flagSurvey(surveyID);
      setState("done");
    } catch (error) {
      setState(errorCode(error) === FLAG_ALREADY_OPEN ? "done" : "error");
    }
  };
  return (
    <button
      type="button"
      className="cp-link cp-review-flag"
      onClick={flag}
      disabled={state === "busy"}
      title="Flag this review for moderator attention"
    >
      {state === "error" ? "Couldn't flag. Try again." : "Flag"}
    </button>
  );
};

export const AgreeButtons = ({ survey }: { survey: ModelsFactrakSurvey }) => {
  const wso = useAppSelector(getWSO);
  const currUser = useAppSelector(getCurrUser);
  const [mine, setMine] = useState(survey.clientAgreement);
  const [agree, setAgree] = useState(survey.totalAgree || 0);
  const [disagree, setDisagree] = useState(survey.totalDisagree || 0);
  const [busy, setBusy] = useState(false);
  if (!survey.id || survey.userID === (currUser && currUser.id)) return null;
  const surveyID = survey.id;

  const choose = async (value: boolean) => {
    setBusy(true);
    try {
      if (mine === value) {
        await wso.factrakService.deleteSurveyAgreement(surveyID);
      } else if (mine !== undefined) {
        await wso.factrakService.updateSurveyAgreement(surveyID, {
          agree: value,
        });
      } else {
        await wso.factrakService.createSurveyAgreement(surveyID, {
          agree: value,
        });
      }
      const next = mine === value ? undefined : value;
      setAgree((n) => n - Number(mine === true) + Number(next === true));
      setDisagree((n) => n - Number(mine === false) + Number(next === false));
      setMine(next);
    } catch {
      setBusy(false);
      return;
    }
    setBusy(false);
  };

  return (
    <>
      <button
        type="button"
        className="cp-review-agree"
        aria-pressed={mine === true}
        disabled={busy}
        onClick={() => choose(true)}
      >
        {agree ? `${agree} agree` : "Agree"}
      </button>
      <button
        type="button"
        className="cp-review-agree"
        aria-pressed={mine === false}
        disabled={busy}
        onClick={() => choose(false)}
      >
        {disagree ? `${disagree} disagree` : "Disagree"}
      </button>
    </>
  );
};

type ReviewCardProps = {
  id?: string;
  flash?: boolean;
  title: ReactNode;
  titleTo?: string;
  date?: string;
  sub?: ReactNode;
  comment?: string;
  recommend?: boolean | null;
  takeAgain?: boolean | null;
  actions?: ReactNode;
  children?: ReactNode;
};

const ReviewCard = ({
  id,
  flash,
  title,
  titleTo,
  date,
  sub,
  comment,
  recommend,
  takeAgain,
  actions,
  children,
}: ReviewCardProps) => (
  <li id={id} className={flash ? "cp-review cp-rv--flash" : "cp-review"}>
    <div className="cp-review-head">
      {titleTo ? (
        <Link
          className="cp-title-link cp-review-title"
          to={titleTo}
          state={{ fromList: true }}
        >
          {title}
        </Link>
      ) : (
        <span className="cp-review-title">{title}</span>
      )}
      {date && <span className="cp-review-date">{date}</span>}
    </div>
    {sub && <div className="cp-review-sub">{sub}</div>}
    {comment && comment.trim() && (
      <p className="cp-review-text">{comment.trim()}</p>
    )}
    <div className="cp-review-foot">
      {answer(recommend, ...RECOMMEND)}
      {answer(takeAgain, ...AGAIN)}
      <span className="cp-review-actions">{actions}</span>
    </div>
    {children}
  </li>
);

export default ReviewCard;
