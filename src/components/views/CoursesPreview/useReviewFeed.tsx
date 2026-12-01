import React, { ReactNode, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ModelsFactrakSurvey } from "wso-api-client/lib/services/types";
import { isForbidden } from "./apiErrors";
import { plural } from "./courseUtils";
import { useLiveEffect } from "./hooks";
import { REVIEWS_PAGE } from "./reviewUtils";
import { TextSkeleton } from "./Skeletons";
import ReviewCard from "./ReviewCard";

type FetchPage = (page: {
  limit: number;
  offset: number;
}) => Promise<{ data?: ModelsFactrakSurvey[] }>;

export const usePagedReviews = (
  fetchPage: FetchPage,
  clearKey: string | number,
  enabled = true
) => {
  const [reviews, setReviews] = useState<ModelsFactrakSurvey[]>([]);
  const [offset, setOffset] = useState(0);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fetched, setFetched] = useState(false);
  const [status, setStatus] = useState<"ok" | "forbidden" | "error">("ok");
  const [olderOpen, setOlderOpen] = useState(false);
  const shown = useRef(clearKey);

  useEffect(() => {
    if (shown.current !== clearKey) {
      shown.current = clearKey;
      setReviews([]);
    }
    setOffset(0);
    setDone(false);
    setStatus("ok");
    setOlderOpen(false);
  }, [clearKey, fetchPage]);

  useLiveEffect(
    (live) => {
      if (!enabled) return;
      setLoading(true);
      fetchPage({ limit: REVIEWS_PAGE, offset })
        .then((res) => {
          if (!live()) return;
          const page = res.data || [];
          setReviews((prev) => (offset === 0 ? page : prev.concat(page)));
          setDone(page.length < REVIEWS_PAGE);
        })
        .catch((e) => {
          if (!live()) return;
          setStatus(isForbidden(e) ? "forbidden" : "error");
        })
        .then(() => live() && setLoading(false))
        .then(() => live() && setFetched(true));
    },
    [fetchPage, offset, enabled]
  );

  return {
    reviews,
    loading,
    done,
    fetched,
    status,
    olderOpen,
    setOlderOpen,
    refreshing: loading && offset === 0 && reviews.length > 0,
    loadMore: () => setOffset(reviews.length),
  };
};

type Feed = ReturnType<typeof usePagedReviews>;

const BLURRED_REVIEW =
  "Hi! Good job on using the web inspector to attempt to find out what the survey is. Consider joining WSO!";

export const BlurredReviews = () => (
  <ul className="cp-review-list cp-review-list--blurred" aria-hidden="true">
    {[0, 1, 2].map((i) => (
      <ReviewCard
        key={i}
        title="A Williams course"
        sub="Fall 2025"
        comment={BLURRED_REVIEW}
        recommend
        takeAgain
      />
    ))}
  </ul>
);

export const ReviewsUnavailable = ({ status }: { status: Feed["status"] }) =>
  status === "forbidden" ? (
    <>
      <p className="cp-placeholder">
        Factrak access needed to read reviews.{" "}
        <Link to="/factrak/policy">See the Factrak policy</Link>
      </p>
      <BlurredReviews />
    </>
  ) : (
    <p className="cp-placeholder">Couldn&apos;t load reviews.</p>
  );

export const ReviewFeed = ({
  feed,
  empty,
  mismatch,
  renderReview,
  hide,
}: {
  feed: Feed;
  empty: string;
  mismatch: ReactNode;
  renderReview: (r: ModelsFactrakSurvey) => ReactNode;
  hide?: Set<number>;
}) => {
  const { loading, done, olderOpen, setOlderOpen, refreshing } = feed;
  const reviews = hide
    ? feed.reviews.filter((r) => !hide.has(r.id || 0))
    : feed.reviews;
  const confirmed = reviews.filter(
    (r) => r.courseLinkVerificationSource !== "mismatch"
  );
  const unconfirmed = reviews.filter(
    (r) => r.courseLinkVerificationSource === "mismatch"
  );
  return (
    <>
      {!loading && reviews.length === 0 && (
        <p className="cp-placeholder">{empty}</p>
      )}
      {confirmed.length > 0 && (
        <ul
          className={refreshing ? "cp-review-list cp-stale" : "cp-review-list"}
        >
          {confirmed.map(renderReview)}
        </ul>
      )}
      {unconfirmed.length > 0 && (
        <div className="cp-reviews-older">
          <button
            type="button"
            className="cp-history-toggle"
            aria-expanded={olderOpen}
            onClick={() => setOlderOpen(!olderOpen)}
          >
            {plural(unconfirmed.length, "review")} {mismatch}{" "}
            <span aria-hidden="true">{olderOpen ? "▴" : "▾"}</span>
          </button>
          {olderOpen && (
            <ul className="cp-review-list">{unconfirmed.map(renderReview)}</ul>
          )}
        </div>
      )}
      {loading && reviews.length === 0 && (
        <ul className="cp-review-list" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <li key={i} className="cp-review" aria-hidden="true">
              <TextSkeleton lines={3} />
            </li>
          ))}
        </ul>
      )}
      {loading && !refreshing && reviews.length > 0 && (
        <p className="cp-placeholder">Loading more reviews…</p>
      )}
      {!loading && !done && reviews.length > 0 && (
        <button
          type="button"
          className="cp-pill cp-more"
          onClick={feed.loadMore}
        >
          Load more
        </button>
      )}
    </>
  );
};
