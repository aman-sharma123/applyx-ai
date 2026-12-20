"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/client/auth-client";

type AuthMode = "login" | "sign-up";

type AuthFormProps = {
  mode: AuthMode;
  nextPath: string;
};

export function AuthForm({ mode, nextPath }: AuthFormProps) {
  const isSignUp = mode === "sign-up";
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsPending(true);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");

    try {
      const result = isSignUp
        ? await authClient.signUp.email({
            name: String(formData.get("name") ?? "").trim(),
            email,
            password,
            callbackURL: nextPath,
          })
        : await authClient.signIn.email({
            email,
            password,
            callbackURL: nextPath,
          });

      if (result.error) {
        setError(
          result.error.status === 429
            ? "Too many attempts. Please wait a moment and try again."
            : isSignUp
              ? "We couldn't create your account. Check your details and try again."
              : "We couldn't sign you in with those details.",
        );
        return;
      }

      router.replace(nextPath);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="auth-card">
      <div className="auth-card-heading">
        <p className="eyebrow">
          {isSignUp ? "Create your account" : "Welcome back"}
        </p>
        <h1>
          {isSignUp
            ? "Start with a clearer view."
            : "Pick up where you left off."}
        </h1>
        <p>
          {isSignUp
            ? "Set up your private career workspace."
            : "Sign in to your ApplyX AI workspace."}
        </p>
      </div>

      <form className="auth-form" onSubmit={handleSubmit}>
        {isSignUp && (
          <label className="field-label" htmlFor="name">
            Full name
            <input
              autoComplete="name"
              id="name"
              maxLength={80}
              minLength={2}
              name="name"
              placeholder="Your name"
              required
              type="text"
            />
          </label>
        )}

        <label className="field-label" htmlFor="email">
          Email address
          <input
            autoComplete="email"
            id="email"
            maxLength={254}
            name="email"
            placeholder="you@example.com"
            required
            type="email"
          />
        </label>

        <label className="field-label" htmlFor="password">
          Password
          <input
            autoComplete={isSignUp ? "new-password" : "current-password"}
            id="password"
            maxLength={128}
            minLength={12}
            name="password"
            placeholder={isSignUp ? "At least 12 characters" : "Your password"}
            required
            type="password"
          />
        </label>

        {error && (
          <p
            aria-live="polite"
            className="form-message form-message-error"
            role="alert"
          >
            {error}
          </p>
        )}

        <button
          className="button button-primary auth-submit"
          disabled={isPending}
          type="submit"
        >
          {isPending ? "Please wait…" : isSignUp ? "Create account" : "Sign in"}
          {!isPending && <span aria-hidden="true">↗</span>}
        </button>
      </form>

      <p className="auth-switch">
        {isSignUp ? "Already have an account?" : "New to ApplyX AI?"}{" "}
        <Link href={isSignUp ? "/login" : "/sign-up"}>
          {isSignUp ? "Sign in" : "Create an account"}
        </Link>
      </p>
      <p className="auth-legal">
        By continuing, you agree to use this workspace for your own career
        materials.
      </p>
    </div>
  );
}
