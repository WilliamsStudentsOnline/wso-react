// React imports
import React, { useEffect } from "react";
import { connect, ConnectedProps } from "react-redux";

// Component imports
import Course from "./Course";
import "../../stylesheets/Catalog.css";

// Redux (Selector, Reducer, Actions) imports
import { doLoadCourses } from "../../../actions/course";
import { getLoadedCourses } from "../../../selectors/course";
import type { AppDispatch, RootState } from "../../../lib/store";

const mapStateToProps = (state: RootState) => ({
  loaded: getLoadedCourses(state),
});

const mapDispatchToProps = (dispatch: AppDispatch) => ({
  onLoad: (newLoadGroup: number) => dispatch(doLoadCourses(newLoadGroup)),
});

const connector = connect(mapStateToProps, mapDispatchToProps);

const Catalog = ({ onLoad, loaded }: ConnectedProps<typeof connector>) => {
  useEffect(() => {
    const scrollEl = document.querySelector(".layout-scroll");
    if (!scrollEl) return undefined;

    const onScroll = () => {
      const nearBottom =
        scrollEl.scrollTop + scrollEl.clientHeight >=
        scrollEl.scrollHeight - 2000;
      const pageFull = loaded.length > 0 && loaded.length % 50 === 0;
      if (nearBottom && pageFull) {
        onLoad(loaded.length / 50 + 1);
      }
    };

    onScroll();
    scrollEl.addEventListener("scroll", onScroll, false);
    return () => {
      scrollEl.removeEventListener("scroll", onScroll, false);
    };
  }, [onLoad, loaded]);

  return (
    <div className="catalog">
      {loaded.map((course) => (
        <Course
          key={`${course.department}${course.peoplesoftNumber}`}
          course={course}
        />
      ))}
    </div>
  );
};

export default connector(Catalog);
