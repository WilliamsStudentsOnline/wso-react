// React imports
import React, { ReactNode, useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router";
import Footer from "./Footer";
import Nav from "./Nav";
import FeedbackFab from "./Feedback/FeedbackFab";
import { WCFMProvider } from "./views/WCFM/WCFMProvider";
import "./stylesheets/Application.css";

export interface LayoutProps {
  children?: ReactNode;
  notice?: string;
  warning?: string;
}

const Layout = ({ children, notice = "", warning = "" }: LayoutProps) => {
  const scroller = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const lastPath = useRef(pathname);
  useLayoutEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    if (navigationType !== "POP" && scroller.current) {
      scroller.current.scrollTop = 0;
    }
  }, [pathname, navigationType]);

  return (
    <WCFMProvider>
      <div className="front dormtrak facebook factrak announcement">
        <Nav />

        <div className="layout-scroll" ref={scroller}>
          <div className="layout-page">
            <div className="layout-body">
              <aside>
                {notice && <section className="notice">{notice}</section>}
                {warning && (
                  <section className="notice">{`Warning: ${warning}`}</section>
                )}
              </aside>

              {children}

              <FeedbackFab />
            </div>

            <Footer />
          </div>
        </div>
      </div>
    </WCFMProvider>
  );
};

export default Layout;
