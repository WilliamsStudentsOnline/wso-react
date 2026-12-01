import React from "react";
import { Line } from "../../ui/Skeleton";

const width = (n: number, min: number, max: number) =>
  `${min + ((n * 37) % (max - min))}%`;

export const RowSkeletons = ({ count = 12 }: { count?: number }) => (
  <ul className="cp-list" aria-busy="true" aria-label="Loading courses">
    {Array.from({ length: count }, (_, i) => (
      // eslint-disable-next-line react/no-array-index-key
      <li key={i} className="cp-item cp-item--skeleton" aria-hidden="true">
        <div className="cp-row">
          <span className="cp-codes">
            <Line width={width(i, 45, 80)} height="0.9em" />
          </span>
          <span className="cp-row-head">
            <Line width={width(i + 3, 30, 65)} height="1em" />
          </span>
          <span className="cp-meta">
            <Line width={width(i + 7, 20, 45)} height="0.85em" />
          </span>
        </div>
      </li>
    ))}
  </ul>
);

export const TextSkeleton = ({ lines = 4 }: { lines?: number }) => (
  <div className="cp-skel-lines cp-skeleton" aria-busy="true">
    {Array.from({ length: lines }, (_, i) => (
      <Line
        // eslint-disable-next-line react/no-array-index-key
        key={i}
        width={i === lines - 1 ? "55%" : width(i + 1, 92, 100)}
      />
    ))}
  </div>
);

const STRIP_ROWS = [..."123456789"];

export const StripsSkeleton = ({
  rows = 8,
  heading,
}: {
  rows?: number;
  heading?: React.ReactNode;
}) => (
  <div className="cp-strips cp-skeleton" aria-busy="true">
    {heading ? (
      <div className="cp-strip-top">
        {heading}
        <Line width="14rem" height="1em" />
      </div>
    ) : (
      <div className="cp-strip-legend">
        <Line width="14rem" height="1em" />
      </div>
    )}
    {STRIP_ROWS.slice(0, rows).map((k, i) => (
      <div className="cp-strip" key={k}>
        <Line width={width(i, 55, 90)} height="1em" />
        <div className="cp-strip-chart">
          <Line width="100%" height="18px" />
        </div>
      </div>
    ))}
  </div>
);

export const CoursePageSkeleton = () => (
  <div
    className="cp-page-grid cp-skeleton"
    aria-busy="true"
    aria-label="Loading course"
  >
    <div className="cp-page-main cp-cat">
      <div className="cp-cat-head">
        <Line width="9rem" height="1.1em" />
        <div className="cp-skel-title">
          <Line width="60%" height="1.6rem" />
        </div>
        <div className="cp-page-tags">
          <Line width="8rem" height="1rem" />
        </div>
      </div>
      <div className="cp-tabs cp-skel-tabs" />
      <div className="cp-cat-section">
        <TextSkeleton lines={6} />
        <div className="cp-page-facts">
          <TextSkeleton lines={3} />
        </div>
      </div>
    </div>
    <div className="cp-page-side">
      <div className="cp-side-block cp-side-term cp-skel-term" />
      <div className="cp-side-block">
        <TextSkeleton lines={6} />
      </div>
      <div className="cp-side-block">
        <TextSkeleton lines={3} />
      </div>
    </div>
  </div>
);

export const RelatedSkeleton = () => (
  <div className="cp-skeleton" aria-busy="true" aria-label="Loading related">
    <div className="cp-cat-section">
      <h4>
        <Line width="14rem" height="1em" />
      </h4>
      <Line width="8rem" height="1em" />
    </div>
    {[0, 1].map((i) => (
      <div key={i} className="cp-cat-section">
        <h4>
          <Line width="12rem" height="1em" />
        </h4>
        <RowSkeletons count={3} />
      </div>
    ))}
  </div>
);

export const ProfessorPageSkeleton = () => (
  <div className="cp-skeleton" aria-busy="true" aria-label="Loading professor">
    <div className="cp-prof-head">
      <div className="cp-prof-photo" />
      <div className="cp-prof-id">
        <div className="cp-skel-title">
          <Line width="12rem" height="1.6rem" />
        </div>
        <TextSkeleton lines={2} />
      </div>
    </div>
    <div className="cp-page-grid">
      <div className="cp-page-main">
        <div className="cp-cat-section">
          <StripsSkeleton />
        </div>
        <div className="cp-cat-section">
          <TextSkeleton lines={6} />
        </div>
      </div>
      <div className="cp-page-side">
        <div className="cp-side-block">
          <TextSkeleton lines={8} />
        </div>
      </div>
    </div>
  </div>
);

export const MineSkeleton = () => (
  <div
    className="cp-skeleton"
    aria-busy="true"
    aria-label="Loading your courses"
  >
    <div className="cp-mine-skel-head">
      <Line width="12rem" height="1.6rem" />
    </div>
    <div className="cp-mine-skel-grid">
      <Line width="100%" height="100%" />
    </div>
    <RowSkeletons count={4} />
  </div>
);

export const InlineSkeleton = ({ width = "10rem" }: { width?: string }) => (
  <span
    className="skeleton cp-inline-skel"
    style={{ width }}
    aria-busy="true"
    aria-label="Loading"
  />
);

const DEPT_PROF_SKELETONS = Array.from({ length: 12 }, (_, i) => i);

export const DeptProfsSkeleton = () => (
  <ul
    className="cp-prof-cards"
    aria-busy="true"
    aria-label="Loading professors"
  >
    {DEPT_PROF_SKELETONS.map((i) => (
      <li key={i} aria-hidden="true">
        <div className="cp-prof-card cp-prof-card--skeleton">
          <Line width={width(i, 45, 80)} height="1em" />
          <Line width={width(i + 5, 30, 60)} height="0.85em" />
        </div>
      </li>
    ))}
  </ul>
);
