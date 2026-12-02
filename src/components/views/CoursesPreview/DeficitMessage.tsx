// React imports
import React, { useState } from "react";
import { useLiveEffect } from "./hooks";
import { Link } from "react-router";
import { useAppSelector } from "../../../lib/store";
import { getWSO } from "../../../lib/authSlice";
import { User } from "../../../lib/types";

const ERROR_ALREADY_REQUESTED = 1560;
const ERROR_INVALID_REASON = 1561;

const ExemptionRequest = () => {
  const wso = useAppSelector(getWSO);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  useLiveEffect(
    (live) => {
      wso.factrakService
        .getCurrentDeficitExemption()
        .then((res) => live() && setSent(!!(res.data && res.data.requested)))
        .catch(() => undefined);
    },
    [wso]
  );

  if (sent) return <p>Exemption requested.</p>;

  if (!open) {
    return (
      <button className="cp-link" type="button" onClick={() => setOpen(true)}>
        Request an exemption
      </button>
    );
  }

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    setSending(true);
    setError("");
    try {
      await wso.factrakService.createDeficitExemption({
        reason: reason.trim(),
      });
      setSent(true);
    } catch (e) {
      const code = (e as { errorCode?: number })?.errorCode;
      if (code === ERROR_ALREADY_REQUESTED) {
        setSent(true);
      } else if (code === ERROR_INVALID_REASON) {
        setError("Please give a reason (up to 1000 characters).");
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <form className="cp-rf cp-exempt" onSubmit={send}>
      <textarea
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        aria-label="Reason for exemption"
        placeholder="Please briefly explain the reason for this request"
        maxLength={1000}
        rows={3}
      />
      {error && (
        <p className="cp-error" role="alert">
          {error}
        </p>
      )}
      <div className="cp-rf-actions">
        <button
          className="cp-rf-submit"
          type="submit"
          disabled={sending || !reason.trim()}
        >
          {sending ? "Sending…" : "Send request"}
        </button>
        <button
          className="cp-link"
          type="button"
          disabled={sending}
          onClick={() => {
            setOpen(false);
            setError("");
          }}
        >
          Cancel
        </button>
      </div>
    </form>
  );
};

// Generates the factrak survey deficit message if necessary
const DeficitMessage = ({ currUser }: { currUser: User | null }) => {
  if (
    currUser &&
    currUser.factrakSurveyDeficit &&
    currUser.factrakSurveyDeficit > 0
  ) {
    return (
      <>
        <strong>
          {`Write just ${currUser.factrakSurveyDeficit} reviews to
            make the blur go away!`}
        </strong>
        <br />
        To write a review, open a professor&apos;s page and click{" "}
        <em>Review this professor</em>, or review a course from{" "}
        <em>Your courses</em>.{" "}
        <Link to="/factrak/policy">See the Factrak policy</Link>
        <br />
        <ExemptionRequest />
        <br />
      </>
    );
  }

  return null;
};

export default DeficitMessage;
