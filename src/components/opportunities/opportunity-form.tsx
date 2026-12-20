"use client";

import { useActionState } from "react";
import { initialOpportunityActionState } from "@/features/opportunities/contracts";
import { createOpportunityAction } from "@/features/opportunities/server/actions";

export function OpportunityForm() {
  const [state, formAction, isPending] = useActionState(
    createOpportunityAction,
    initialOpportunityActionState,
  );

  return (
    <form action={formAction} className="opportunity-form">
      <div className="form-grid-two">
        <label className="field-label" htmlFor="roleTitle">
          Role title
          <input
            id="roleTitle"
            maxLength={200}
            minLength={2}
            name="roleTitle"
            placeholder="Senior product designer"
            required
          />
        </label>
        <label className="field-label" htmlFor="company">
          Company <span className="field-optional">Optional</span>
          <input
            id="company"
            maxLength={200}
            name="company"
            placeholder="Company name"
          />
        </label>
      </div>
      <label className="field-label" htmlFor="description">
        Job description
        <textarea
          id="description"
          maxLength={30_000}
          minLength={20}
          name="description"
          placeholder="Paste the role details you want to keep with this opportunity."
          required
          rows={5}
        />
      </label>
      <div className="form-footer">
        <p
          aria-live="polite"
          className={`form-message${state.status === "error" ? "form-message-error" : ""}`}
        >
          {state.message ?? "Only saved to your private ApplyX workspace."}
        </p>
        <button
          className="button button-primary"
          disabled={isPending}
          type="submit"
        >
          {isPending ? "Saving…" : "Save opportunity"}
          {!isPending && <span aria-hidden="true">↗</span>}
        </button>
      </div>
    </form>
  );
}
