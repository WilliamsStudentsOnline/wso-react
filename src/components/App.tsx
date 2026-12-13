import React, { Suspense, lazy, useEffect, useState } from "react";

// Component Imports
import "./stylesheets/Application.css";
import Layout from "./Layout";
import Homepage from "./Homepage";

// Redux/routing
import { getWSO, getIdentityToken, getAPIToken } from "../lib/authSlice";
import {
  removeCredentials,
  setAuthReady,
  updateAPIToken,
  updateIdentityToken,
  updateUser,
} from "../lib/authSlice";
import { useAppSelector, useAppDispatch } from "../lib/store";

import {
  Routes,
  Route,
  Navigate,
  useNavigate,
  useLocation,
} from "react-router";

import { tokenIsExpired } from "../lib/axiosAuth";
import jwtDecode from "jwt-decode";
import RequireScope from "../router-permissions";
import usePageTracking from "../lib/usePageTracking";
import { WSOToken } from "../lib/types";

// More component imports
const About = lazy(() => import("./views/Misc/About"));
const Team = lazy(() => import("./views/Misc/Team"));
const MobilePrivacyPolicy = lazy(
  () => import("./views/Misc/MobilePrivacyPolicy")
);
const FacebookMain = lazy(() => import("./views/Facebook/FacebookMain"));
const DormtrakMain = lazy(() => import("./views/Dormtrak/DormtrakMain"));
const FactrakRoutes = lazy(
  () => import("./views/CoursesPreview/FactrakRoutes")
);
const BooktrakMain = lazy(() => import("./views/Booktrak/BooktrakMain"));
const DiningMain = lazy(() => import("./views/Dining/DiningMain"));
const DailyMessagesCalendar = lazy(
  () => import("./views/DailyMessages/DailyMessagesCalendar")
);
const DailyMessagesMain = lazy(
  () => import("./views/DailyMessages/DailyMessagesMain")
);
const Error404 = lazy(() => import("./views/Errors/Error404"));
const Login = lazy(() => import("./Login"));
const Error403 = lazy(() => import("./views/Errors/Error403"));
const Error500 = lazy(() => import("./views/Errors/Error500"));
const Error = lazy(() => import("./views/Errors/Error"));
const BulletinMain = lazy(
  () => import("./views/BulletinsDiscussions/BulletinMain")
);
const DiscussionMain = lazy(
  () => import("./views/BulletinsDiscussions/DiscussionMain")
);
const AdminMain = lazy(() => import("./views/Admin/AdminMain"));
const AskEphelia = lazy(() => import("./views/AskEphelia/AskEphelia"));

const BulletinsPathRedirect = () => {
  const location = useLocation();
  const to = `${location.pathname.replace(/^\/bulletins/, "/bulletin")}${
    location.search
  }`;
  return <Navigate to={to} replace />;
};

const App = () => {
  const dispatch = useAppDispatch();
  const apiToken = useAppSelector(getAPIToken);
  const identityToken = useAppSelector(getIdentityToken);
  const wso = useAppSelector(getWSO);

  const navigateTo = useNavigate();
  const [initialized, setInitialized] = useState(false);
  usePageTracking();

  const getIPIdentityToken = async () => {
    try {
      const tokenResponse = await wso.authService.getIdentityToken({
        useIP: true,
      });
      const newIdenToken = tokenResponse.token;
      dispatch(updateIdentityToken(newIdenToken));
    } catch (error) {
      navigateTo("/error", { replace: true, state: { error } });
    }
  };

  const updateAPI = async () => {
    if (identityToken !== "") {
      try {
        const apiTokenResponse =
          await wso.authService.getAPIToken(identityToken);
        const newAPIToken = apiTokenResponse.token;
        dispatch(updateAPIToken(newAPIToken));
      } catch (error) {
        // possibly expired token, clear and report error to user
        dispatch(removeCredentials());
        // TODO: should we redirect to login page or get new based on IP?
        navigateTo("/error", { replace: true, state: { error } });
      }
    }
  };

  useEffect(() => {
    const randomWSO = async () => {
      if (document.title === "WSO: Williams Students Online") {
        try {
          const wsoResponse = await wso.miscService.getWords();
          document.title = `WSO: ${wsoResponse.data}`;
        } catch {
          // Do nothing - it's fine to gracefully handle this with the default title
        }
      }
    };

    const initialize = async () => {
      if (identityToken === "" || tokenIsExpired(identityToken)) {
        await getIPIdentityToken();
      }

      setInitialized(true);
    };

    initialize();
    randomWSO();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Each time identityToken is updated, we query for the new API token, update the API and
   * authentication that we use.
   */
  useEffect(() => {
    if (initialized) {
      updateAPI();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identityToken, initialized]);

  /**
   * Each time the authentication mechanism/ API is updated, see if we need to update the current
   * user information.
   */
  useEffect(() => {
    let isMounted = true;
    const updateUserInfo = async () => {
      if (apiToken === "") {
        return;
      }

      try {
        const decoded = jwtDecode<WSOToken>(apiToken);
        if (decoded?.tokenLevel === 3) {
          const userResponse = await wso.userService.getUser("me");
          if (isMounted) {
            dispatch(updateUser(userResponse.data));
          }
        } else if (isMounted) {
          dispatch(setAuthReady(true));
        }
      } catch (error) {
        if (isMounted) {
          dispatch(setAuthReady(true));
        }
        navigateTo("/error", { replace: true, state: { error } });
      }
    };

    updateUserInfo();

    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wso]);

  return (
    <Layout>
      <Suspense fallback={null}>
        <Routes>
          <Route index element={<Homepage />} />
          {/* Various modules */}
          <Route
            path="facebook/*"
            element={
              <RequireScope token={apiToken} name="facebook">
                <FacebookMain />
              </RequireScope>
            }
          />
          <Route path="bulletin/*" element={<BulletinMain />} />
          <Route path="bulletins/*" element={<BulletinsPathRedirect />} />
          <Route path="discussions/*" element={<DiscussionMain />} />
          <Route
            path="factrak/*"
            element={
              <RequireScope token={apiToken} name="courses">
                <FactrakRoutes />
              </RequireScope>
            }
          />
          <Route
            path="booktrak/*"
            element={
              <RequireScope token={apiToken} name="booktrak">
                <BooktrakMain />
              </RequireScope>
            }
          />
          <Route
            path="dormtrak/*"
            element={
              <RequireScope token={apiToken} name="dormtrak">
                <DormtrakMain />
              </RequireScope>
            }
          />
          <Route
            path="schedulecourses/*"
            element={<Navigate to="/factrak" replace />}
          />
          <Route path="dining/*" element={<DiningMain />} />
          <Route path="ephelia" element={<AskEphelia />} />
          <Route
            path="daily-messages/calendar/:month?"
            element={<DailyMessagesCalendar />}
          />
          <Route
            path="daily-messages/week/:date?"
            element={<DailyMessagesCalendar mode="week" />}
          />
          <Route path="daily-messages/:date?" element={<DailyMessagesMain />} />
          <Route
            path="admin/*"
            element={
              <RequireScope token={apiToken} name="admin">
                <AdminMain />
              </RequireScope>
            }
          />
          {/* Static Content Pages */}
          <Route path="about" element={<About />} />
          <Route path="team" element={<Team />} />
          <Route
            path="mobile-privacy-policy"
            element={<MobilePrivacyPolicy />}
          />
          <Route path="login" element={<Login />} />
          {/* Error-handling Pages */}
          <Route path="403" element={<Error403 />} />
          <Route path="404" element={<Error404 />} />
          <Route path="500" element={<Error500 />} />
          <Route path="error" element={<Error />} />
          <Route path="*" element={<Error404 />} />
        </Routes>
      </Suspense>
    </Layout>
  );
};

export default App;
