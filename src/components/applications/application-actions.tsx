"use client";

import { useActionState } from "react";
import {
  applicationStatuses,
  initialApplicationActionState,
} from "@/features/applications/contracts";
import {
  createApplicationAction,
  updateApplicationStatusAction,
} from "@/features/applications/server/actions";
import {
  applicationStatusLabels,
  type ApplicationStatus,
} from "@/features/applications/status";

export function TrackOpportunityForm({
  opportunityId,
}: {
  opportunityId: string;
}) {
  const [state, formAction, isPending] = useActionState(
    createApplicationAction,
    initialApplicationActionState,
  );

  return (
    <form action={formAction} className="track-form">
      <input name="opportunityId" type="hidden" value={opportunityId} />
      <button
        className="button button-subtle"
        disabled={isPending}
        type="submit"
      >
        {isPending ? "Adding…" : "Track application"}
        {!isPending && <span aria-hidden="true">＋</span>}
      </button>
      {state.message && (
        <span aria-live="polite" className="inline-form-message" role="status">
          {state.message}
        </span>
      )}
    </form>
  );
}

export function ApplicationStatusForm({
  applicationId,
  currentStatus,
}: {
  applicationId: string;
  currentStatus: ApplicationStatus;
}) {
  const [state, formAction, isPending] = useActionState(
    updateApplicationStatusAction,
    initialApplicationActionState,
  );

  return (
    <form action={formAction} className="application-status-form">
      <input name="applicationId" type="hidden" value={applicationId} />
      <label className="sr-only" htmlFor={`status-${applicationId}`}>
        Application status
      </label>
      <select
        defaultValue={currentStatus}
        id={`status-${applicationId}`}
        name="status"
      >
        {applicationStatuses.map((status) => (
          <option key={status} value={status}>
            {applicationStatusLabels[status]}
          </option>
        ))}
      </select>
      <button
        className="button button-subtle button-small"
        disabled={isPending}
        type="submit"
      >
        {isPending ? "Saving…" : "Update"}
      </button>
      {state.message && (
        <span aria-live="polite" className="inline-form-message" role="status">
          {state.message}
        </span>
      )}
    </form>
  );
}
