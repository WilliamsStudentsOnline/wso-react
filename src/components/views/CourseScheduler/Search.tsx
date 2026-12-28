// React imports
import React from "react";
import { connect, ConnectedProps } from "react-redux";

// Component imports
import "../../stylesheets/Search.css";

// Redux (Selector, Reducer, Actions) imports
import { doSearchCourse, doResetLoad } from "../../../actions/course";
import {
  getSearchedCourses,
  getLoadedCourses,
  getQuery,
} from "../../../selectors/course";
import type { AppDispatch, RootState } from "../../../lib/store";

const mapStateToProps = (state: RootState) => ({
  catalog: getSearchedCourses(state),
  loadedCourses: getLoadedCourses(state),
  query: getQuery(state),
});

const mapDispatchToProps = (dispatch: AppDispatch) => ({
  onSearch: (query: string) => dispatch(doSearchCourse(query)),
  resetLoad: () => dispatch(doResetLoad()),
});

const connector = connect(mapStateToProps, mapDispatchToProps);

const Search = ({
  query,
  onSearch,
  resetLoad,
}: ConnectedProps<typeof connector>) => {
  const onChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const { value } = event.target;
    onSearch(value);
    resetLoad();
  };

  return (
    <div className="search">
      <i className="material-icons md-36">search</i>
      <input
        id="course-search"
        type="text"
        placeholder="Search by course title, code, or instructors!"
        value={query}
        onChange={onChange}
      />
    </div>
  );
};

export default connector(Search);
