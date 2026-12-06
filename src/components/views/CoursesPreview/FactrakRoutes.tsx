import React from "react";
import { Navigate, useParams } from "react-router";
import { useAppSelector } from "../../../lib/store";
import { getCurrUser } from "../../../lib/authSlice";
import { userTypeStudent } from "../../../constants/general";
import CoursesPreview, { ExtraPage } from "./CoursesPreview";
import { professorPath } from "./courseUtils";

const ExtraRoute = ({ page }: { page: ExtraPage }) => {
  const currUser = useAppSelector(getCurrUser);
  if (!currUser) return null;
  if (currUser.type !== userTypeStudent) return <Navigate to="/403" replace />;
  return <CoursesPreview page={page} />;
};

const FactrakRoutes = () => {
  const splat = useParams()["*"] || "";
  const oldProfessor = splat.match(/^(?:professors|courses\/\d+)\/(\d+)/);
  if (oldProfessor) {
    return <Navigate to={professorPath(Number(oldProfessor[1]))} replace />;
  }
  if (splat === "policy" || splat === "recent") {
    return <ExtraRoute page={splat} />;
  }
  if (splat && !/^(course|professor|attribute)\//.test(splat)) {
    return <Navigate to="/factrak" replace />;
  }
  return <CoursesPreview />;
};

export default FactrakRoutes;
