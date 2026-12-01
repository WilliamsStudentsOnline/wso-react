import React, { ReactNode } from "react";
import { Link } from "react-router";
import {
  CoursesListingResponse,
  CoursesSectionResponse,
  CoursesTermCourseResponse,
} from "wso-api-client/lib/services/types";
import {
  codes,
  courseDreqs,
  coursePagePath,
  meetingSummary,
  uniqueInstructors,
} from "./courseUtils";
import { Collapse } from "./Collapse";
import { DreqBadges, InstructorList } from "./CourseParts";
import useCourseActions from "./CourseActions";
import { RowProps } from "./RowDetail";

const RowTitle = ({
  title,
  to,
  children,
}: {
  title?: string;
  to?: string;
  children?: ReactNode;
}) => (
  <span className="cp-row-head">
    {to ? (
      <Link
        className="cp-title cp-title-link"
        title={title}
        to={to}
        state={{ fromList: true }}
      >
        {title}
      </Link>
    ) : (
      <span className="cp-title" title={title}>
        {title}
      </span>
    )}
    {children && <span className="cp-tags">{children}</span>}
  </span>
);

type RowShellProps = {
  crseID?: string;
  listings?: CoursesListingResponse[];
  title?: string;
  strm?: number;
  professorID?: number;
  mine?: {
    strm?: number;
    sections?: CoursesSectionResponse[];
  };
  tags?: ReactNode;
  meta?: ReactNode;
  metaTitle?: string;
  row: RowProps;
  idPrefix?: string;
};

export const RowShell = ({
  crseID = "",
  listings,
  title,
  strm,
  professorID,
  mine,
  tags,
  meta,
  metaTitle,
  row: { open, ready, onToggle, rowRef, children },
  idPrefix = "cp-detail",
}: RowShellProps) => {
  const codeList = codes({ listings });
  const codeText = codeList.join(" / ");
  const detailID = `${idPrefix}-${crseID}`;
  const actions = useCourseActions({
    crseID,
    title,
    mine,
    active: open,
  });
  return (
    <li
      ref={open ? rowRef : undefined}
      className={open ? "cp-item cp-item--open" : "cp-item"}
    >
      <div className="cp-row">
        <button
          type="button"
          className="cp-row-toggle"
          aria-expanded={open}
          aria-controls={detailID}
          aria-label={`${codeText}: ${title || ""}`}
          onClick={onToggle}
        />
        <span className="cp-codes" title={codeText}>
          {codeList.map((code) => (
            <span key={code}>{code}</span>
          ))}
        </span>
        <RowTitle
          title={title}
          to={crseID ? coursePagePath(crseID, strm, professorID) : undefined}
        >
          {tags}
        </RowTitle>
        {meta && (
          <span
            className="cp-meta"
            title={metaTitle || (typeof meta === "string" ? meta : undefined)}
          >
            {meta}
          </span>
        )}
        {open && <span className="cp-row-actions">{actions.buttons}</span>}
      </div>
      {actions.panel}
      <Collapse open={open && ready}>
        <div className="cp-expand" id={detailID}>
          {children}
        </div>
      </Collapse>
    </li>
  );
};

type CourseRowProps = {
  course: CoursesTermCourseResponse;
  lead?: string;
  rating?: ReactNode;
  row: RowProps;
  idPrefix?: string;
};

const CourseRow = ({ course: c, lead, rating, ...rest }: CourseRowProps) => {
  const dreqs = courseDreqs(c);
  const cancelled = c.status === "cancelled";
  const instructors = uniqueInstructors(c.sections);
  const meetings = meetingSummary(c.sections);
  const metaTitle = [lead, instructors.map((i) => i.name).join(", "), meetings]
    .filter(Boolean)
    .join("; ");
  const meta = metaTitle && (
    <>
      {lead && <span>{lead}</span>}
      {lead ? (
        instructors.length > 0 && (
          <span className="cp-meta-next">
            <InstructorList instructors={instructors} />
          </span>
        )
      ) : (
        <InstructorList instructors={instructors} />
      )}
      {meetings && (
        <span
          className={
            lead || instructors.length > 0 ? "cp-meta-next" : undefined
          }
        >
          {meetings}
        </span>
      )}
    </>
  );
  return (
    <RowShell
      crseID={c.crseID}
      listings={c.listings}
      title={c.title}
      strm={c.strm}
      professorID={
        instructors.length === 1
          ? instructors[0].userID || undefined
          : undefined
      }
      mine={{ strm: c.strm, sections: c.sections }}
      meta={meta}
      metaTitle={metaTitle}
      tags={
        (cancelled || rating || dreqs.length > 0) && (
          <>
            {cancelled && (
              <em className="cp-badge cp-badge--muted">cancelled</em>
            )}
            {rating}
            <DreqBadges dreqs={dreqs} />
          </>
        )
      }
      // eslint-disable-next-line react/jsx-props-no-spreading
      {...rest}
    />
  );
};

export default CourseRow;
