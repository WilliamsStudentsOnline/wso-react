// React imports
import React, { useState } from "react";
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

  if (sent) return <p>Request sent.</p>;

  if (!open) {
    return (
      <button
        className="inline-button"
        type="button"
        onClick={() => setOpen(true)}
      >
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
    <form onSubmit={send}>
      <textarea
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        aria-label="Reason for exemption"
        maxLength={1000}
        rows={3}
      />
      {error && <p>{error}</p>}
      <button
        className="inline-button"
        type="submit"
        disabled={sending || !reason.trim()}
      >
        Send
      </button>
      &ensp;
      <button
        className="inline-button"
        type="button"
        disabled={sending}
        onClick={() => {
          setOpen(false);
          setError("");
        }}
      >
        Cancel
      </button>
    </form>
  );
};

// Generates the factrak survey deficit message if necessary
const FactrakDeficitMessage = ({ currUser }: { currUser: User | null }) => {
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
        To write a review, just search a prof&apos;s name directly above, or
        click a department on the left to see a list of profs in that
        department. Then click the link on the prof&apos;s page to write a
        review!
        <br />
        <ExemptionRequest />
        <br />
      </>
    );
  }

  return null;
};

export default FactrakDeficitMessage;
