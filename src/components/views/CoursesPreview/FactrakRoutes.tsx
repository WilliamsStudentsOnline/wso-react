import React from "react";
import { Navigate, useParams } from "react-router";
import { useAppSelector } from "../../../lib/store";
import { getCurrUser } from "../../../lib/authSlice";
import { userTypeStudent } from "../../../constants/general";
import { ServiceHeader } from "../../ui";
import CoursesPreview from "./CoursesPreview";
import { professorPath } from "./courseUtils";
import FactrakPolicy from "./FactrakPolicy";

const PolicyPage = () => {
  const currUser = useAppSelector(getCurrUser);
  if (!currUser) return null;
  if (currUser.type !== userTypeStudent) return <Navigate to="/403" replace />;
  return (
    <>
      <ServiceHeader
        title="Factrak"
        titleTo="/factrak"
        tabs={[
          { to: "/factrak", label: "Courses", end: true },
          { to: "/factrak/policy", label: "Policy" },
        ]}
      />
      <FactrakPolicy />
    </>
  );
};

const FactrakRoutes = () => {
  const splat = useParams()["*"] || "";
  const oldProfessor = splat.match(/^(?:professors|courses\/\d+)\/(\d+)/);
  if (oldProfessor) {
    return <Navigate to={professorPath(Number(oldProfessor[1]))} replace />;
  }
  if (splat === "policy") return <PolicyPage />;
  if (splat && !/^(course|professor|attribute)\//.test(splat)) {
    return <Navigate to="/factrak" replace />;
  }
  return <CoursesPreview />;
};

export default FactrakRoutes;
