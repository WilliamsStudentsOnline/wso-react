// React imports
import React, { useEffect } from "react";
import { connect, ConnectedProps } from "react-redux";
import { Link } from "react-router";

// External imports
import axios from "axios";

// Component imports
import "../../stylesheets/Scheduler.css";
import Catalog from "./Catalog";
import NotificationList from "./NotificationList";
import SubMenu from "./SubMenu";
import Search from "./Search";
import Timetable from "./Timetable";
import AdditionalOptions from "./AdditionalOptions";
import { useSchedulerSync } from "./useSchedulerSync";

// Redux (Selector, Reducer, Actions) imports
import { getCurrSubMenu } from "../../../selectors/schedulerUtils";
import { changeSem, doSubmenuChange } from "../../../actions/schedulerUtils";
import { doLoadCatalog } from "../../../actions/course";
import type { Catalog as CatalogData } from "../../../lib/scheduler";
import { DEFAULT_SEMESTER_INDEX } from "../../../lib/scheduler";
import { containsOneOfScopes, scopes } from "../../../lib/general";
import { useAppSelector } from "../../../lib/store";
import type { AppDispatch, RootState } from "../../../lib/store";
import { getAPIToken } from "../../../lib/authSlice";

const mapStateToProps = (state: RootState) => ({
  active: getCurrSubMenu(state),
});

const mapDispatchToProps = (dispatch: AppDispatch) => ({
  doUpdateSemester: (semester: number) => dispatch(changeSem(semester)),
  doChangeSubmenu: (newState: string) => dispatch(doSubmenuChange(newState)),
  loadCatalog: (catalog: CatalogData) => dispatch(doLoadCatalog(catalog)),
});

const connector = connect(mapStateToProps, mapDispatchToProps);

const Scheduler = ({
  doUpdateSemester,
  doChangeSubmenu,
  active,
  loadCatalog,
}: ConnectedProps<typeof connector>) => {
  const token = useAppSelector(getAPIToken);
  const synced = useSchedulerSync();
  useEffect(() => {
    if (!synced) return;
    const loadCatalogCourses = (prohibitFactrak = false) => {
      // if logged in as student, fetch catalog with factrak reviews
      let jsonURL = "/courses.json";
      if (
        !prohibitFactrak &&
        token &&
        containsOneOfScopes(token, [scopes.ScopeFactrakFull])
      ) {
        jsonURL = "/courses-factrak.json";
      }

      const axios_headers: Record<string, string> = {
        "X-Requested-With": "XMLHttpRequest",
      };

      if (!prohibitFactrak && token) {
        axios_headers["Authorization"] = "Bearer " + token;
      }

      axios<CatalogData>({
        url: jsonURL,
        headers: axios_headers,
      }).then((response) => {
        if (response.status !== 200) {
          loadCatalogCourses(true);
        } else {
          loadCatalog(response.data);
        }
      });
    };

    loadCatalogCourses();
    doUpdateSemester(DEFAULT_SEMESTER_INDEX);
  }, [doUpdateSemester, loadCatalog, token, synced]);

  useEffect(() => {
    if (active !== "Catalog" && active !== "Timetable") {
      doChangeSubmenu("Timetable");
    }
  }, [active, doChangeSubmenu]);

  const getActive = () => {
    switch (active) {
      case "Catalog":
        return (
          <div className="row">
            <div className="column">
              <Search />
              <Catalog />
            </div>
            <AdditionalOptions />
          </div>
        );
      case "Timetable":
        return (
          <div className="row">
            <Timetable />
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="app">
      <div className="app-header">
        <h1>Course Scheduler</h1>
        <Link to="/factrak">Try the new Factrak</Link>
      </div>
      <NotificationList />
      <div className="row">
        <div className="sub-menu-column">
          <SubMenu />
        </div>
        <div
          className={
            active === "Catalog"
              ? "main-container"
              : "main-container overflow-hidden"
          }
        >
          {getActive()}
        </div>
      </div>
    </div>
  );
};

export default connector(Scheduler);
