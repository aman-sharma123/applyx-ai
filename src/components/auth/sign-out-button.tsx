"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/client/auth-client";

export function SignOutButton() {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [hasError, setHasError] = useState(false);

  async function signOut() {
    setIsPending(true);
    setHasError(false);

    try {
      const result = await authClient.signOut();
      if (result.error) {
        setHasError(true);
        setIsPending(false);
        return;
      }
      router.replace("/");
    } catch {
      setHasError(true);
      setIsPending(false);
    }
  }

  return (
    <div className="sign-out-wrap">
      <button
        className="sign-out-button"
        disabled={isPending}
        onClick={signOut}
        type="button"
      >
        <span aria-hidden="true">↗</span>
        {isPending ? "Signing out…" : "Sign out"}
      </button>
      {hasError && (
        <p className="sign-out-error" role="status">
          Sign out failed. Try again.
        </p>
      )}
    </div>
  );
}
