import React, { useState } from "react";
import { Link } from "react-router";
import { CoursesCourseRelatedResponse } from "wso-api-client/lib/services/types";
import { useAppSelector } from "../../../lib/store";
import { getWSO } from "../../../lib/authSlice";
import {
  AttributeNames,
  attributeLabel,
  attributePath,
  lastTaught,
  professorPath,
  offeredText,
} from "./courseUtils";
import CourseRow, { RowShell } from "./CourseRow";
import { RelatedSkeleton } from "./Skeletons";
import useRowDetail from "./RowDetail";
import { useLiveEffect } from "./hooks";

type CourseRelatedProps = {
  crseID: string;
  strm?: number;
  attributeNames: AttributeNames;
};

const CourseRelated = ({
  crseID,
  strm,
  attributeNames,
}: CourseRelatedProps) => {
  const wso = useAppSelector(getWSO);
  const rows = useRowDetail();
  const [related, setRelated] = useState<CoursesCourseRelatedResponse | null>(
    null
  );

  useLiveEffect(
    (live) => {
      wso.coursesService
        .getCatalogCourseRelated(crseID, strm ? { strm } : undefined)
        .then((res) => res.data || {})
        .catch(() => ({}) as CoursesCourseRelatedResponse)
        .then((data) => live() && setRelated(data));
    },
    [wso, crseID, strm]
  );

  if (!related) return <RelatedSkeleton />;

  const attributeStrm = related.strm || strm;
  const professors = related.professors || [];
  const attributes = related.attributes || [];
  if (!professors.length && !attributes.length) {
    return <p className="cp-placeholder">No related courses found.</p>;
  }

  return (
    <div className="cp-related">
      {professors.map(({ instructor, courses }) => {
        const userID = (instructor && instructor.userID) || 0;
        const name = instructor && instructor.name;
        return (
          <div key={userID} className="cp-cat-section">
            <h4>Also taught by {name}</h4>
            <ul className="cp-list">
              {(courses || []).map((c) => {
                const key = `p${userID}:${c.crseID}`;
                const last = lastTaught(c).strm || undefined;
                return (
                  <RowShell
                    key={key}
                    crseID={c.crseID}
                    listings={c.listings}
                    title={c.title}
                    strm={last}
                    mine={{ strm: last }}
                    meta={last ? offeredText(last) : undefined}
                    idPrefix={`cp-rel-p${userID}`}
                    row={rows.rowProps(key, c.crseID, last)}
                  />
                );
              })}
            </ul>
            <p className="cp-related-more">
              <Link to={professorPath(userID)} state={{ fromList: true }}>
                All courses by {name}
              </Link>
            </p>
          </div>
        );
      })}
      {attributes.map(({ code = "", courses }) => (
        <div key={code} className="cp-cat-section">
          <h4>Other {attributeLabel(code, attributeNames)}</h4>
          <ul className="cp-list">
            {(courses || []).map((c) => {
              const key = `a${code}:${c.crseID}`;
              return (
                <CourseRow
                  key={key}
                  course={c}
                  lead={c.strm ? offeredText(c.strm) : undefined}
                  idPrefix={`cp-rel-a${code}`}
                  row={rows.rowProps(key, c.crseID, c.strm)}
                />
              );
            })}
          </ul>
          <p className="cp-related-more">
            <Link
              to={attributePath(code, attributeStrm)}
              state={{ fromList: true }}
            >
              See all
            </Link>
          </p>
        </div>
      ))}
    </div>
  );
};

export default CourseRelated;
