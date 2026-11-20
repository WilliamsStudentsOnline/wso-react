import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import {
  CoursesTermCourseResponse,
  CoursesTermResponse,
} from "wso-api-client/lib/services/types";
import {
  AttributeNames,
  TermLoader,
  attributeLabel,
  attributePath,
  byFirstCode,
  currentTerm,
  plural,
  termLabelOf,
} from "./courseUtils";
import { BackButton, PageTitle } from "./CourseParts";
import CourseRow from "./CourseRow";
import RatingChip, { FactrakScores } from "./RatingChip";
import { RowSkeletons } from "./Skeletons";
import TermHeader from "./TermHeader";
import { useScrollMemory } from "./PageMemory";
import useRowDetail from "./RowDetail";
import { useLiveEffect } from "./hooks";

type AttributePageProps = {
  code: string;
  attributeNames: AttributeNames;
  terms: CoursesTermResponse[];
  loadTerm: TermLoader;
  loadScores: (strm: number) => Promise<FactrakScores>;
};

type Listed = {
  strm: number;
  courses: CoursesTermCourseResponse[];
  scores: FactrakScores;
};

const AttributePage = ({
  code,
  attributeNames,
  terms,
  loadTerm,
  loadScores,
}: AttributePageProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const termParam = Number(new URLSearchParams(location.search).get("term"));
  const strm =
    (terms.find((t) => t.strm === termParam) || currentTerm(terms) || {})
      .strm || 0;
  const [listed, setListed] = useState<Listed | null>(null);
  const [failed, setFailed] = useState(false);
  const rows = useRowDetail();
  const { close } = rows;

  useScrollMemory(code);

  useLiveEffect(
    (live) => {
      if (!strm) return;
      setFailed(false);
      Promise.all([loadTerm(strm, false), loadScores(strm)])
        .then(([payload, scores]) => {
          if (!live()) return;
          setListed({
            strm,
            scores,
            courses: payload.courses
              .filter((c) => (c.attributes || []).includes(code))
              .sort(byFirstCode),
          });
        })
        .catch(() => live() && setFailed(true));
    },
    [strm, code, loadTerm, loadScores]
  );

  useEffect(() => {
    close();
  }, [strm, code, close]);

  const termLabel = termLabelOf(terms, strm);
  const courses = listed ? listed.courses : [];
  const stale = !!listed && listed.strm !== strm;

  return (
    <div className="cp-page">
      <div className="cp-page-sticky cp-dept-sticky">
        <BackButton />
        <PageTitle prefix={code}>
          {attributeLabel(code, attributeNames)}
        </PageTitle>
      </div>
      <TermHeader
        terms={terms}
        strm={strm || null}
        onChange={(next) =>
          navigate(attributePath(code, next), {
            replace: true,
            state: location.state,
          })
        }
      />
      <h3 className="cp-dept-h">
        {listed && !stale
          ? `${plural(courses.length, "course")}${
              termLabel ? ` in ${termLabel}` : ""
            }`
          : " "}
      </h3>
      {failed && <p className="cp-placeholder">Couldn&apos;t load courses.</p>}
      {!listed && !failed && <RowSkeletons count={6} />}
      <ul className={stale ? "cp-list cp-list--stale" : "cp-list"}>
        {courses.map((c) => (
          <CourseRow
            key={c.crseID}
            course={c}
            rating={
              c.crseID && listed && listed.scores[c.crseID] ? (
                <RatingChip score={listed.scores[c.crseID]} />
              ) : undefined
            }
            idPrefix="cp-attr"
            row={rows.rowProps(c.crseID || "", c.crseID, c.strm)}
          />
        ))}
      </ul>
    </div>
  );
};

export default AttributePage;
