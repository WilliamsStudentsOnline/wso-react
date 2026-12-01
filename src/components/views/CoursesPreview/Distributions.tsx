import React, { useState } from "react";
import {
  CoursesDistributionsResponse,
  CoursesPlanDistributions,
} from "wso-api-client/lib/services/types";
import { getWSO } from "../../../lib/authSlice";
import { useAppSelector } from "../../../lib/store";
import { useMyCourses } from "./MyCourses";
import { useLiveEffect } from "./hooks";

const DISTRIBUTIONS: Array<{
  key: keyof CoursesPlanDistributions;
  label: string;
  needed: number;
}> = [
  { key: "div1", label: "Div I", needed: 3 },
  { key: "div2", label: "Div II", needed: 3 },
  { key: "div3", label: "Div III", needed: 3 },
  { key: "ws", label: "WS", needed: 2 },
  { key: "qfr", label: "QFR", needed: 1 },
  { key: "dpe", label: "DPE", needed: 1 },
];

const Distributions = ({
  value,
  busy = false,
}: {
  value?: CoursesDistributionsResponse;
  busy?: boolean;
}) => {
  const earned: CoursesPlanDistributions = (value && value.earned) || {};
  const planned: CoursesPlanDistributions = (value && value.withPlanned) || {};
  const needed: CoursesPlanDistributions = (value && value.needed) || {};
  return (
    <ul
      className={busy ? "cp-dist cp-dist--busy" : "cp-dist"}
      aria-label="Distribution requirements"
      aria-busy={busy || undefined}
    >
      {DISTRIBUTIONS.map((x) => {
        const need = needed[x.key] || x.needed;
        const have = earned[x.key] || 0;
        const more = Math.max(0, (planned[x.key] || 0) - have);
        const met = have >= need;
        const text = [
          `${x.label}: ${have} of ${need} earned`,
          more > 0 ? `${more} more planned` : "",
        ]
          .filter(Boolean)
          .join(", ");
        return (
          <li
            key={x.key}
            className={met ? "cp-dist-item cp-dist-item--met" : "cp-dist-item"}
            title={text}
          >
            <span className="cp-dist-label">{x.label}</span>
            <span className="cp-dist-count" aria-label={text}>
              {have}/{need}
            </span>
            <span className="cp-dist-pips" aria-hidden="true">
              {Array.from({ length: need }, (_, i) => {
                let kind = "";
                if (i < have) kind = " cp-dist-pip--on";
                else if (i < have + more) kind = " cp-dist-pip--plan";
                // eslint-disable-next-line react/no-array-index-key
                return <span key={i} className={`cp-dist-pip${kind}`} />;
              })}
            </span>
          </li>
        );
      })}
    </ul>
  );
};

export const MyDistributions = () => {
  const wso = useAppSelector(getWSO);
  const my = useMyCourses();
  const [value, setValue] = useState<CoursesDistributionsResponse>();
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);

  useLiveEffect(
    (live) => {
      if (!my.loaded) return;
      setBusy(true);
      wso.coursesService
        .getMyDistributions()
        .then((res) => {
          if (!live()) return;
          setValue(res.data);
          setFailed(false);
        })
        .catch(() => live() && setFailed(true))
        .then(() => live() && setBusy(false));
    },
    [wso, my.loaded, my.entries]
  );

  if (failed && !value) return null;
  return <Distributions value={value} busy={busy && !value} />;
};
