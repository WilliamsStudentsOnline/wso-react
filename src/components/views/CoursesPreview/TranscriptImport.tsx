import React, { useState } from "react";
import {
  CoursesMyCourseResponse,
  CoursesTranscriptPreviewResponse,
  CoursesTranscriptRow,
} from "wso-api-client/lib/services/types";
import { useAppSelector } from "../../../lib/store";
import { getWSO } from "../../../lib/authSlice";
import { firstCode } from "./courseUtils";
import { termOf, useMyCourses } from "./MyCourses";

const Codes = ({
  items,
}: {
  items: { key: string; code: string; tip: string }[];
}) => (
  <ul className="cp-ti-codes">
    {items.map((i) => (
      <li key={i.key} title={i.tip}>
        {i.code}
      </li>
    ))}
  </ul>
);

const rowCodes = (rows: CoursesTranscriptRow[]) =>
  rows.map((r) => ({
    key: `${r.code}:${r.strm}`,
    code: r.code || "",
    tip: `${r.catalogTitle || r.title || ""}, ${r.termLabel || ""}`,
  }));

const myCodes = (list: CoursesMyCourseResponse[]) =>
  list.map((e) => ({
    key: String(e.id),
    code: firstCode(e) || e.title || "",
    tip: `${e.title || ""}, ${(termOf(e) || { label: "Bookmarks" }).label}`,
  }));

const TranscriptImport = ({
  preview,
  onClose,
  onDone,
}: {
  preview: CoursesTranscriptPreviewResponse;
  onClose: () => void;
  onDone: (note: string) => void;
}) => {
  const wso = useAppSelector(getWSO);
  const my = useMyCourses();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const rows = preview.rows || [];
  const add = rows.filter((r) => r.status === "add");
  const keep = rows.filter((r) => r.status === "keep");
  const unmatched = rows.filter((r) => r.status === "unmatched");
  const remove = preview.remove || [];
  const reviewed = preview.reviewed || [];
  const refs = rows.filter((r) => r.crseID);
  const through = rows.find((r) => r.strm === preview.through);

  const run = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const res = await wso.coursesService.importMyTranscript({
        courses: refs.map((r) => ({
          crseID: r.crseID || "",
          strm: r.strm || 0,
        })),
      });
      await my.refresh();
      const n = res.data || {};
      onDone(`Imported: ${n.added || 0} added, ${n.removed || 0} removed.`);
    } catch (e) {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <div className="cp-ti">
      <h3>
        Replace your courses through{" "}
        {(through && through.termLabel) || "the last semester"}?
      </h3>
      {add.length > 0 && (
        <>
          <h4>Will add ({add.length})</h4>
          <Codes items={rowCodes(add)} />
        </>
      )}
      {keep.length > 0 && (
        <>
          <h4>Already on your list ({keep.length})</h4>
          <Codes items={rowCodes(keep)} />
        </>
      )}
      {remove.length > 0 && (
        <>
          <h4>Will remove ({remove.length})</h4>
          <Codes items={myCodes(remove)} />
        </>
      )}
      {reviewed.length > 0 && (
        <>
          <h4>Kept because you reviewed them ({reviewed.length})</h4>
          <Codes items={myCodes(reviewed)} />
        </>
      )}
      {unmatched.length > 0 && (
        <>
          <h4>Won&apos;t add ({unmatched.length})</h4>
          <Codes items={rowCodes(unmatched)} />
        </>
      )}
      {failed && (
        <p className="cp-error" role="alert">
          Couldn&apos;t import your courses.
        </p>
      )}
      <div className="cp-ti-actions">
        <button
          type="button"
          className="cp-pill on"
          disabled={busy || refs.length === 0}
          onClick={run}
        >
          {busy ? "Importing…" : "Replace courses"}
        </button>
        <button type="button" className="cp-pill" onClick={onClose}>
          Cancel
        </button>
      </div>
    </div>
  );
};

export default TranscriptImport;
