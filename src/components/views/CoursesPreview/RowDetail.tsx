import React, {
  ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  CoursesCourseInSemesterResponse,
  CoursesCourseResponse,
} from "wso-api-client/lib/services/types";
import { useAppSelector } from "../../../lib/store";
import { getWSO } from "../../../lib/authSlice";
import CourseDetail from "./CourseDetail";
import { useLiveEffect } from "./hooks";

type Selected = { key: string; crseID: string; strm?: number };

export type RowProps = {
  open: boolean;
  ready: boolean;
  rowRef: React.Ref<HTMLLIElement>;
  onToggle: () => void;
  children: ReactNode;
};

const useRowDetail = (onCanonicalError?: (e: unknown) => void) => {
  const wso = useAppSelector(getWSO);
  const [selected, setSelected] = useState<Selected | null>(null);
  const [detail, setDetail] = useState<CoursesCourseInSemesterResponse | null>(
    null
  );
  const [canonical, setCanonical] = useState<CoursesCourseResponse | null>(
    null
  );
  const [detailLoading, setDetailLoading] = useState(false);
  const [canonicalLoading, setCanonicalLoading] = useState(false);
  const openRowRef = useRef<HTMLLIElement | null>(null);
  const onErrorRef = useRef(onCanonicalError);
  onErrorRef.current = onCanonicalError;

  useLiveEffect(
    (live) => {
      setDetail(null);
      setCanonical(null);
      if (!selected) return;
      setDetailLoading(!!selected.strm);
      setCanonicalLoading(true);
      if (selected.strm) {
        wso.coursesService
          .getCourseInSemester(selected.strm, selected.crseID)
          .then((res) => live() && setDetail(res.data || null))
          .catch(() => live() && setDetail(null))
          .then(() => live() && setDetailLoading(false));
      }
      wso.coursesService
        .getCatalogCourse(selected.crseID)
        .then((res) => live() && setCanonical(res.data || null))
        .catch((e) => {
          if (!live()) return;
          setCanonical(null);
          if (onErrorRef.current) onErrorRef.current(e);
        })
        .then(() => live() && setCanonicalLoading(false));
    },
    [wso, selected]
  );

  useEffect(() => {
    if (openRowRef.current) {
      openRowRef.current.scrollIntoView({ block: "nearest" });
    }
  }, [selected, detailLoading, canonicalLoading]);

  const close = useCallback(() => setSelected(null), []);
  const toggle = (next: Selected) =>
    setSelected((prev) => (prev && prev.key === next.key ? null : next));

  const ready =
    !!selected &&
    !detailLoading &&
    !canonicalLoading &&
    !!canonical &&
    canonical.crseID === selected.crseID;

  const rowProps = (key: string, crseID?: string, strm?: number): RowProps => ({
    open: !!selected && selected.key === key,
    ready,
    rowRef: openRowRef,
    onToggle: () => {
      if (crseID) toggle({ key, crseID, strm });
    },
    children: (
      <CourseDetail
        detail={detail}
        detailLoading={detailLoading || canonicalLoading}
        canonical={canonical}
      />
    ),
  });

  return {
    selectedKey: selected ? selected.key : null,
    close,
    rowProps,
  };
};

export default useRowDetail;
