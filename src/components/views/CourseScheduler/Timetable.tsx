// React imports
import React, { useEffect, useState } from "react";
import { connect, ConnectedProps } from "react-redux";

// External imports
import domtoimage from "dom-to-image";
import {
  dayConversionGCal,
  nextDateWithDay,
  toDayArray,
} from "../../../lib/scheduler";
import type { CatalogCourse } from "../../../lib/scheduler";

// Component imports
import Schedule from "./Schedule";
import Course from "./Course";
import "../../stylesheets/Timetable.css";
import Select from "../../Select";

// Redux (Selector, Reducer, Actions) imports
import { getAddedCourses, getHiddenCourses } from "../../../selectors/course";
import {
  getSemester,
  getTimeFormat,
  getOrientation,
} from "../../../selectors/schedulerUtils";
import { doRemoveSemesterCourses } from "../../../actions/course";
import {
  changeSem,
  changeTimeFormat,
  changeOrientation,
} from "../../../actions/schedulerUtils";
import { DATES, SEMESTERS } from "../../../constants/constants";
import { getCurrUser, getWSO } from "../../../lib/authSlice";
import { useAppSelector } from "../../../lib/store";
import {
  exportMeetingsGoogleCalendar,
  exportMeetingsICS,
  hasTermDates,
  TermDates,
} from "../CoursesPreview/scheduleExport";
import type { AppDispatch, RootState } from "../../../lib/store";

type Semester = "Fall" | "Winter" | "Spring";

const mapStateToProps = (state: RootState) => ({
  added: getAddedCourses(state),
  currSem: getSemester(state),
  twelveHour: getTimeFormat(state),
  horizontal: getOrientation(state),
  hidden: getHiddenCourses(state),
});

const mapDispatchToProps = (dispatch: AppDispatch) => ({
  semChange: (newSem: number) => dispatch(changeSem(newSem)),
  timeFormatChange: (twelveHour: boolean) =>
    dispatch(changeTimeFormat(twelveHour)),
  orientationToggle: (horizontal: boolean) =>
    dispatch(changeOrientation(horizontal)),
  removeSemesterCourses: (semester: string) =>
    dispatch(doRemoveSemesterCourses(semester)),
});

const connector = connect(mapStateToProps, mapDispatchToProps);

const Timetable = ({
  added = [],
  semChange,
  currSem,
  twelveHour,
  timeFormatChange,
  horizontal,
  orientationToggle,
  removeSemesterCourses,
  hidden = [],
}: ConnectedProps<typeof connector>) => {
  const [sortOrder, updateSortOrder] = useState("Alphabetical(A-Z)");
  const wso = useAppSelector(getWSO);
  const user = useAppSelector(getCurrUser);
  const [terms, setTerms] = useState<Array<TermDates & { strm?: number }>>([]);

  useEffect(() => {
    if (!user) return;
    wso.coursesService
      .listCourseTerms()
      .then((res) => setTerms(res.data || []))
      .catch(() => {});
  }, [user, wso]);

  const courseShortTitle = (course: CatalogCourse) => {
    return course.department + course.number;
  };

  // Defines sorting orders
  const sortOrders: Record<
    string,
    (courses: CatalogCourse[]) => CatalogCourse[]
  > = {
    "Alphabetical(A-Z)": (courses) =>
      courses.concat().sort((a, b) => {
        return courseShortTitle(a).localeCompare(courseShortTitle(b));
      }),
    "Reverse Alphabetical (Z-A)": (courses) =>
      courses.concat().sort((a, b) => {
        return courseShortTitle(b).localeCompare(courseShortTitle(a));
      }),
    "Earliest Added First": (courses) => courses,
    "Latest Added First": (courses) => courses.concat().reverse(),
  };

  const semAdded = added.filter(
    (course) => course.semester === SEMESTERS[currSem]
  );

  // Only export the courses that are visible and of the current semester. Gives more convenince since
  // the user does not need to remove extra courses before exporting.
  const semAddedVisible = semAdded.filter(
    (course) => hidden.indexOf(course) === -1
  );

  const courseString = (course: CatalogCourse) => {
    return `${course.department} ${course.number} ${course.titleLong}`;
  };

  const exportImage = () => {
    // Select the correct component based on the current mode.
    const schedule = horizontal
      ? document.querySelector<HTMLElement>(".schedule-horizontal")
      : document.querySelector<HTMLElement>(".schedule-vertical");

    // Good to get the correct width because the library defaults can be wonky
    const scheduleWidth = horizontal
      ? document.querySelector<HTMLElement>(".day-horizontal")?.offsetWidth
      : document.querySelector<HTMLElement>(".schedule-vertical")?.offsetWidth;

    if (!schedule) return;

    domtoimage
      .toPng(schedule, {
        style: {
          margin: "0",
          overflow: "visible visible",
          width: String(scheduleWidth),
        },
      })
      .then((dataUrl) => {
        window.open()?.document.write(`<img src="${dataUrl}" />`);
      });
  };

  const strm = semAddedVisible[0]?.semID;
  const term = terms.find((t) => t.strm === strm);

  const termMeetings = () =>
    semAddedVisible.flatMap((course) =>
      (course.meetings || [])
        .filter((meeting) => meeting.days !== "FORG")
        .map((meeting, i) => ({
          uid: `${course.semID}-${course.peoplesoftNumber}-${i}`,
          summary: courseString(course),
          location: meeting.facility || undefined,
          description: course.descriptionSearch || undefined,
          days: meeting.days,
          start: meeting.start,
          end: meeting.end,
        }))
    );

  const exportGoogleCalendar = () =>
    exportMeetingsGoogleCalendar(termMeetings(), term)
      .then((n) =>
        window.alert(
          `Added ${n} ${n === 1 ? "class" : "classes"} to Google Calendar.`
        )
      )
      .catch((err: Error) => window.alert(err.message));

  const exportICS = () => {
    if (strm && hasTermDates(term)) {
      exportMeetingsICS(termMeetings(), strm, term);
      return;
    }
    let calendar =
      "BEGIN:VCALENDAR\nVERSION:2.0\nCALSCALE:GREGORIAN\nMETHOD:PUBLISH\n";
    const timeZone = "TZID=America/New_York:";

    for (const course of semAddedVisible) {
      if (course.meetings === null) {
        // this course hasn't set any meeting times, skipping it
        continue;
      }
      for (const meeting of course.meetings) {
        if (!meeting.days || meeting.days === "FORG") {
          continue;
        }

        const meetingStartDate = nextDateWithDay(
          DATES[course.semester as Semester].START,
          toDayArray(meeting.days)
        );

        let result = "BEGIN:VEVENT\n";
        result += `SUMMARY:${courseString(course)}\n`;
        result += `RRULE:FREQ=WEEKLY;UNTIL=${
          DATES[course.semester as Semester].END
        }T000000Z;BYDAY=${dayConversionGCal(meeting.days)}`;
        result += `DTSTART;${timeZone}${meetingStartDate}T${meeting.start.replace(
          ":",
          ""
        )}00\n`;
        result += `DTEND;${timeZone}${meetingStartDate}T${meeting.end.replace(
          ":",
          ""
        )}00\n`;
        result += `LOCATION:${meeting.facil}\n`;
        result += `DESCRIPTION:${course.descriptionSearch}\n`;
        result += "END:VEVENT\n";
        calendar += result;
      }
    }
    calendar += "END:VCALENDAR";

    const uriContent = `data:text/calendar;charset=utf-8,${encodeURIComponent(
      calendar
    )}`;
    const link = document.createElement("a");
    link.href = uriContent;
    link.download = "WSO_export.ics";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const addedComponent = () => {
    return (
      <div className="added">
        <div className="added-courses">
          <span>Added Courses:</span>
          <div className="added-sort">
            Sort By:
            <Select
              onChange={(event) => {
                updateSortOrder(event.target.value);
              }}
              options={Object.keys(sortOrders)}
              value={sortOrder}
              valueList={Object.keys(sortOrders)}
              style={{
                display: "inline",
                margin: "5px 0px 5px 20px",
                padding: "4px",
              }}
            />
          </div>
        </div>

        {sortOrders[sortOrder](semAdded || []).map((course) => (
          <Course
            course={course}
            key={course.department + course.peoplesoftNumber}
            location="timetable"
          />
        ))}
      </div>
    );
  };

  // Checks if there are components (e.g. corresponding lab session) that the user might have
  // forgotten to add
  const courseWarnings = () => {
    const errorCourses: string[] = [];

    for (const course of semAdded) {
      const components = course.components.slice();

      for (const otherCourse of semAdded) {
        if (otherCourse.courseID === course.courseID) {
          const componentIndex = components.indexOf(otherCourse.classType);

          if (componentIndex !== -1) components.splice(componentIndex, 1);
        }

        if (components.length === 0) break;
      }

      if (components.length !== 0) {
        for (const component of components)
          errorCourses.push(
            `${component} session for ${course.department} ${course.number}!`
          );
      }
    }

    if (errorCourses.length < 1) return null;

    return (
      <div className="course-warnings">
        <div className="course-warnings-header">JUST A NOTE!</div>
        Remember to include the following:
        <ol>
          {errorCourses.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ol>
      </div>
    );
  };

  const helpMessage = () => {
    return (
      <div className="help-message">
        <div className="help-header">No courses added!</div>
        <div className="help-body">
          Add courses to your timetable by heading to the Catalog and searching
          for them!
        </div>
      </div>
    );
  };

  const semester = () => {
    const semesterStudy = ["Fall Semester", "Winter Study", "Spring Semester"];
    if (currSem < 3 && currSem >= 0) return semesterStudy[currSem];
    return "Unknown";
  };

  return (
    <div className="timetable">
      <div className="timetable-header row">
        <div className="column">
          <span>
            <button
              onClick={() => semChange(currSem - 1)}
              disabled={currSem <= 0}
              className="change-semester-button"
              type="button"
            >
              <i className="material-icons">keyboard_arrow_left</i>
            </button>
            {`${semester()} Timetable`}
            <button
              onClick={() => semChange(currSem + 1)}
              disabled={currSem >= 2}
              className="change-semester-button"
              type="button"
            >
              <i className="material-icons">keyboard_arrow_right</i>
            </button>
          </span>
        </div>
      </div>
      <Schedule />
      <div className="export-options">
        <button onClick={exportImage} type="button">
          <i className="material-icons">photo</i>
          <span>Export to .png</span>
        </button>
        <button onClick={exportICS} type="button">
          <i className="material-icons">calendar_today</i>
          <span>Export to .ics</span>
        </button>
        {hasTermDates(term) && (
          <button onClick={exportGoogleCalendar} type="button">
            <i className="material-icons">event</i>
            <span>Export to GCal</span>
          </button>
        )}
        <button onClick={() => timeFormatChange(!twelveHour)} type="button">
          <i className="material-icons">access_time</i>
          <span>{twelveHour ? "12-Hour Time" : "24-Hour Time"}</span>
        </button>
        <button onClick={() => orientationToggle(!horizontal)} type="button">
          <i className="material-icons">
            {horizontal ? "crop_landscape" : "crop_portrait"}
          </i>
          <span>{horizontal ? "Horizontal" : "Vertical"}</span>
        </button>
        <button
          onClick={() => removeSemesterCourses(SEMESTERS[currSem])}
          type="button"
        >
          <i className="material-icons">delete_sweep</i>
          <span>Remove All</span>
        </button>
      </div>

      {courseWarnings()}
      {semAdded.length > 0 ? addedComponent() : helpMessage()}
    </div>
  );
};

export default connector(Timetable);
