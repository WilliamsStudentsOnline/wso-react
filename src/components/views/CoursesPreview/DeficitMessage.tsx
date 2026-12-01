// React imports
import React, { useState } from "react";
import { useAppSelector } from "../../../lib/store";
import { getAPIToken, getWSO } from "../../../lib/authSlice";
import { containsOneOfScopes, scopes } from "../../../lib/general";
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

  if (sent) return <p>Request sent.</p>;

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
        setError("You already have a request for this semester.");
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
  const token = useAppSelector(getAPIToken);
  const admin = containsOneOfScopes(token, [scopes.ScopeFactrakAdmin]);
  if (
    !admin &&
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
        To write a review, open a professor&apos;s page and click Review this
        professor, or review a course from Your courses.
        <br />
        <ExemptionRequest />
        <br />
      </>
    );
  }

  return null;
};

export default DeficitMessage;
