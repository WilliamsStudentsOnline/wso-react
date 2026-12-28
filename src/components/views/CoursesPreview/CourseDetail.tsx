import React from "react";
import { Link } from "react-router";
import {
  CoursesCourseInSemesterResponse,
  CoursesCourseResponse,
} from "wso-api-client/lib/services/types";
import {
  catalogYearOf,
  classFacts,
  componentName,
  coursePagePath,
  codeDreqs,
  groupCrossListed,
  groupDreqs,
  hasMultipleCodes,
  liveSections,
  meetingText,
  sectionName,
} from "./courseUtils";
import {
  DreqBadges,
  Facts,
  InstructorList,
  SectionToggle,
  useSectionToggle,
} from "./CourseParts";
import CatalogText, { catalogPlainText } from "./CatalogText";
import { useMyCourses } from "./MyCourses";

type CourseDetailProps = {
  detail: CoursesCourseInSemesterResponse | null;
  detailLoading: boolean;
  canonical: CoursesCourseResponse | null;
};

const EARLIER_PREVIEW = 3;

const CourseDetail = ({
  detail,
  detailLoading,
  canonical,
}: CourseDetailProps) => {
  const my = useMyCourses();
  const crseID =
    (detail && detail.crseID) || (canonical && canonical.crseID) || "";
  const strm = detail ? detail.strm : undefined;
  const { busySection, sectionError, toggleSection } = useSectionToggle(
    crseID,
    strm
  );
  const title = (detail && detail.title) || (canonical && canonical.title);
  if (!title || detailLoading) return null;
  const year = catalogYearOf(strm);
  const history = (canonical && canonical.history) || [];
  const alsoOffered = history.filter(
    (h) =>
      h.strm !== strm &&
      year !== undefined &&
      catalogYearOf(h.strm) === year &&
      h.status !== "cancelled"
  );
  const earlier = history.filter(
    (h) =>
      h.strm !== undefined &&
      h.status !== "cancelled" &&
      (strm === undefined || h.strm < strm) &&
      !alsoOffered.includes(h)
  );

  const sections = detail ? liveSections(detail.sections) : [];
  const components = new Set(sections.map((s) => s.component));
  const showCodes = hasMultipleCodes(sections);
  const sectionGroups = groupCrossListed(sections);
  const allCodes = sections.map((s) => s.code || "").filter(Boolean);
  const myEntry = strm && crseID ? my.find(crseID, strm) : undefined;
  const missing = (
    (myEntry &&
      (myEntry.sections || []).length > 0 &&
      myEntry.missingComponents) ||
    []
  ).map(componentName);
  const description =
    (detail && detail.description) || (canonical && canonical.description);

  return (
    <div className="cp-sum">
      <div className="cp-sum-main">
        {description && (
          <p
            className="cp-desc cp-desc--clamp"
            title={catalogPlainText(description)}
          >
            <CatalogText text={description} />
          </p>
        )}
        {detail && <Facts facts={classFacts(detail)} />}
      </div>

      <div className="cp-sum-side">
        {detail && detail.term && (
          <p className="cp-sum-term cp-sum-term--head">
            <strong>{detail.term.label}</strong>
            {alsoOffered.length > 0 && (
              <>
                {" "}
                (also:{" "}
                {alsoOffered.map((h, n) => (
                  <React.Fragment key={h.strm}>
                    {n > 0 && ", "}
                    <Link
                      to={coursePagePath(crseID, h.strm)}
                      state={{ fromList: true }}
                    >
                      {h.label}
                    </Link>
                  </React.Fragment>
                ))}
                )
              </>
            )}
          </p>
        )}
        {sections.length > 0 && (
          <table className="cp-grid cp-grid--mini">
            <thead>
              <tr>
                <th>Instructor</th>
                <th>Times</th>
                <th>Class#</th>
                {strm && (
                  <th>
                    <span className="cp-sr">Your courses</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {sectionGroups.map((group) => {
                const chosen =
                  strm &&
                  group.find(
                    (m) => m.classNbr && my.bySection(strm, m.classNbr)
                  );
                const s = chosen || group[0];
                const groupCodes = group
                  .map((m) => m.code || "")
                  .filter(Boolean)
                  .sort();
                const merged = groupCodes.length > 1;
                return (
                  <tr key={s.classNbr}>
                    <td>
                      <InstructorList instructors={s.instructors} />
                    </td>
                    <td>
                      {components.size > 1 && (
                        <span className="cp-grid-comp">{s.component}</span>
                      )}
                      {(s.meetings || []).length
                        ? (s.meetings || []).map(meetingText).join(", ")
                        : "TBA"}
                    </td>
                    <td>
                      {merged ? (
                        <span className="cp-subtle">
                          {groupCodes.length === new Set(allCodes).size
                            ? "All listings"
                            : groupCodes.join(" / ")}
                        </span>
                      ) : (
                        <>
                          {s.classNbr}
                          {showCodes && s.code && (
                            <span className="cp-subtle">, {s.code}</span>
                          )}
                        </>
                      )}
                      {showCodes && detail && (
                        <span className="cp-sec-dreq">
                          <DreqBadges
                            dreqs={
                              merged
                                ? groupDreqs(detail, groupCodes, allCodes)
                                : codeDreqs(detail, s.code)
                            }
                          />
                        </span>
                      )}
                    </td>
                    {strm && (
                      <td className="cp-sec-cell">
                        {s.classNbr && (
                          <SectionToggle
                            chosen={!!chosen}
                            busy={group.some((m) => busySection === m.classNbr)}
                            label={sectionName(s, showCodes && !merged)}
                            section={s}
                            strm={strm}
                            onClick={() => toggleSection(s.classNbr || 0)}
                          />
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {sections.length > 0 && missing.length > 0 && (
          <p className="cp-sec-note cp-sec-note--remind">
            Remember to add the {missing.join(" and ")}{" "}
            {missing.length > 1 ? "sections" : "section"}.
          </p>
        )}
        {sectionError && (
          <p className="cp-sec-note" role="alert">
            {sectionError}
          </p>
        )}
        {earlier.length > 0 && (
          <p className="cp-sum-term cp-subtle">
            Earlier:{" "}
            {earlier
              .slice(0, EARLIER_PREVIEW)
              .map((h) => h.label)
              .join(", ")}
            {earlier.length > EARLIER_PREVIEW &&
              ` (+${earlier.length - EARLIER_PREVIEW} more)`}
          </p>
        )}
        {crseID && (
          <Link
            className="cp-open-page"
            to={coursePagePath(crseID, strm)}
            state={{ fromList: true }}
          >
            Open course page <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>
    </div>
  );
};

export default CourseDetail;
