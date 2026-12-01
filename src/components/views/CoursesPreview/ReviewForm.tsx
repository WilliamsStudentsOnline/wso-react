import React, { useState } from "react";
import {
  CoursesInstructorResponse,
  CoursesSectionResponse,
  FactrakSurveyCreateParams,
  FactrakSurveyUpdateParams,
  ModelsFactrakSurvey,
} from "wso-api-client/lib/services/types";
import { useAppSelector } from "../../../lib/store";
import { getWSO } from "../../../lib/authSlice";
import { hasMultipleCodes, sectionLabel } from "./courseUtils";
import { useMyCourses } from "./MyCourses";
import { COMMENT_MIN } from "./reviewUtils";
import { apiErrorText } from "./apiErrors";

type Rating = number | undefined;
type YesNo = boolean | undefined;

type RatingKey =
  | "courseWorkload"
  | "approachability"
  | "courseStimulating"
  | "leadLecture"
  | "promoteDiscussion"
  | "outsideHelpfulness"
  | "mentalHealthSupport";
const RATINGS: Array<[RatingKey, string]> = [
  [
    "courseWorkload",
    "How does the workload compare to other courses you've taken?",
  ],
  ["approachability", "How approachable was this professor?"],
  ["courseStimulating", "How stimulating was this professor's course?"],
  [
    "leadLecture",
    "If applicable, how effective was this professor at lecturing?",
  ],
  [
    "promoteDiscussion",
    "If applicable, how effective was this professor at promoting discussion?",
  ],
  ["outsideHelpfulness", "How helpful was this professor outside of class?"],
  [
    "mentalHealthSupport",
    "If applicable, how good was this professor at supporting student mental health?",
  ],
];
const SCALE = [1, 2, 3, 4, 5, 6, 7];

const scaleLabel = (n: number) => {
  if (n === 1) return "1, least";
  if (n === SCALE.length) return `${n}, most`;
  return String(n);
};

const YesNoField = ({
  name,
  label,
  value,
  onChange,
}: {
  name: string;
  label: string;
  value: YesNo;
  onChange: (v: boolean) => void;
}) => (
  <div className="cp-rf-q" role="radiogroup" aria-labelledby={`${name}-q`}>
    <span id={`${name}-q`} className="cp-rf-q-label">
      {label}
    </span>
    <span className="cp-rf-seg cp-rf-seg--yn">
      {(
        [
          [true, "Yes"],
          [false, "No"],
        ] as const
      ).map(([v, text]) => (
        <label key={text} className={value === v ? "on" : undefined}>
          <input
            type="radio"
            name={name}
            checked={value === v}
            onChange={() => onChange(v)}
          />
          <span>{text}</span>
        </label>
      ))}
    </span>
  </div>
);

const RatingField = ({
  name,
  label,
  value,
  onChange,
}: {
  name: string;
  label: string;
  value: Rating;
  onChange: (v: number) => void;
}) => (
  <div className="cp-rf-q" role="radiogroup" aria-labelledby={`${name}-q`}>
    <span id={`${name}-q`} className="cp-rf-q-label">
      {label}
    </span>
    <span className="cp-rf-seg">
      {SCALE.map((n) => (
        <label key={n} className={value === n ? "on" : undefined}>
          <input
            type="radio"
            name={name}
            checked={value === n}
            aria-label={scaleLabel(n)}
            onChange={() => onChange(n)}
          />
          <span aria-hidden="true">{n}</span>
        </label>
      ))}
    </span>
  </div>
);

const ratingsOf = (
  s: ModelsFactrakSurvey
): Partial<Record<RatingKey, Rating>> => ({
  courseWorkload: s.courseWorkload,
  approachability: s.approachability,
  courseStimulating: s.courseStimulating,
  leadLecture: s.leadLecture,
  promoteDiscussion: s.promoteDiscussion,
  outsideHelpfulness: s.outsideHelpfulness,
  mentalHealthSupport: s.mentalHealthSupport,
});

type ReviewFormProps = {
  strm?: number;
  sections?: CoursesSectionResponse[];
  classNbr?: number;
  title?: string;
  heading?: boolean;
  edit?: { surveyID: number; survey: ModelsFactrakSurvey };
  onCancel: () => void;
  onDone: (message: string) => void;
};

const ReviewForm = ({
  strm,
  sections = [],
  classNbr,
  title,
  heading = true,
  edit,
  onCancel,
  onDone,
}: ReviewFormProps) => {
  const wso = useAppSelector(getWSO);
  const my = useMyCourses();
  const [picked, setPicked] = useState<number | undefined>(classNbr);
  const [professor, setProfessor] = useState<number | undefined>(undefined);
  const given = edit && edit.survey;
  const [recommend, setRecommend] = useState<YesNo>(
    given ? given.wouldRecommendCourse : undefined
  );
  const [another, setAnother] = useState<YesNo>(
    given ? given.wouldTakeAnother : undefined
  );
  const [ratings, setRatings] = useState<Partial<Record<RatingKey, Rating>>>(
    given ? ratingsOf(given) : {}
  );
  const [comment, setComment] = useState((given && given.comment) || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const surveyID = edit && edit.surveyID;

  const classNbrOf =
    picked || (sections.length === 1 ? sections[0].classNbr : undefined);
  const selected = sections.find((s) => s.classNbr === classNbrOf);
  const instructors = (selected && selected.instructors) || [];
  const choices = instructors.filter(
    (i): i is CoursesInstructorResponse & { userID: number } => !!i.userID
  );
  const needsProfessor = !edit && instructors.length > 1;
  const professorID =
    choices.length === 1 && needsProfessor ? choices[0].userID : professor;

  const commentLength = comment.trim().length;
  const ready =
    !busy &&
    commentLength >= COMMENT_MIN &&
    (edit || !!classNbrOf) &&
    (!needsProfessor || !!professorID);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError(null);
    const fields: FactrakSurveyUpdateParams = {
      comment: comment.trim(),
      wouldRecommendCourse: recommend,
      wouldTakeAnother: another,
      ...ratings,
    };
    try {
      if (surveyID) {
        await wso.factrakService.updateSurvey(surveyID, fields);
      } else {
        const params: FactrakSurveyCreateParams = {
          ...(fields as FactrakSurveyCreateParams),
          comment: comment.trim(),
          courseFormat: "in-person",
          strm,
          classNbr: classNbrOf,
          professorID: needsProfessor ? professorID : undefined,
        };
        await wso.factrakService.createSurvey(params);
      }
    } catch (err) {
      setError(apiErrorText(err, "Couldn't save your review. Try again."));
      setBusy(false);
      return;
    }
    my.refresh();
    onDone(surveyID ? "Review updated" : "Review posted");
  };

  let headingText = title ? `Review ${title}` : "Review";
  if (edit) headingText = "Edit your review";

  return (
    <form className="cp-rf" onSubmit={submit}>
      {heading && <h4 className="cp-rf-title">{headingText}</h4>}
      <div className="cp-rf-cols">
        <div className="cp-rf-main">
          {!edit && sections.length > 1 && !classNbr && (
            <label className="cp-rf-field">
              <span className="cp-rf-label">Section</span>
              <select
                value={picked || ""}
                onChange={(ev) => {
                  setPicked(Number(ev.target.value) || undefined);
                  setProfessor(undefined);
                }}
              >
                <option value="" disabled>
                  Choose a section
                </option>
                {sections.map((s) => (
                  <option key={s.classNbr} value={s.classNbr}>
                    {sectionLabel(s, hasMultipleCodes(sections))}
                  </option>
                ))}
              </select>
            </label>
          )}
          {needsProfessor && (
            <label className="cp-rf-field">
              <span className="cp-rf-label">Professor</span>
              <select
                value={professorID || ""}
                onChange={(ev) =>
                  setProfessor(Number(ev.target.value) || undefined)
                }
              >
                <option value="" disabled>
                  Choose a professor
                </option>
                {choices.map((i) => (
                  <option key={i.userID} value={i.userID}>
                    {i.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <YesNoField
            name="cp-rf-recommend"
            label="Would you recommend this course to a friend?"
            value={recommend}
            onChange={setRecommend}
          />
          <YesNoField
            name="cp-rf-another"
            label="Would you take another course with this professor?"
            value={another}
            onChange={setAnother}
          />
          <div className="cp-rf-q" aria-hidden="true">
            <span />
            <span className="cp-rf-seg-ends">
              <span>Least</span>
              <span>Most</span>
            </span>
          </div>
          {RATINGS.map(([key, label]) => (
            <RatingField
              key={key}
              name={`cp-rf-${key}`}
              label={label}
              value={ratings[key]}
              onChange={(n) => setRatings({ ...ratings, [key]: n })}
            />
          ))}
        </div>
        <label className="cp-rf-field cp-rf-field--block cp-rf-side">
          <span className="cp-rf-label">Comments</span>
          <textarea
            value={comment}
            placeholder={`Minimum ${COMMENT_MIN} characters`}
            onChange={(ev) => setComment(ev.target.value)}
          />
          <span
            className={
              commentLength >= COMMENT_MIN
                ? "cp-rf-count cp-rf-count--ok"
                : "cp-rf-count"
            }
          >
            {commentLength} / {COMMENT_MIN} characters
          </span>
        </label>
      </div>
      {error && (
        <p className="cp-error" role="alert">
          {error}
        </p>
      )}
      <div className="cp-rf-actions">
        <button type="submit" className="cp-rf-submit" disabled={!ready}>
          {/* eslint-disable-next-line no-nested-ternary */}
          {busy ? "Saving…" : edit ? "Save changes" : "Post review"}
        </button>
        <button type="button" className="cp-link" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
};

export default ReviewForm;
