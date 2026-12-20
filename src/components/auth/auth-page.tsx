import Link from "next/link";
import { AuthForm } from "./auth-form";

type AuthPageProps = {
  mode: "login" | "sign-up";
  nextPath: string;
};

export function AuthPage({ mode, nextPath }: AuthPageProps) {
  return (
    <main className="auth-page">
      <Link aria-label="ApplyX AI home" className="brand" href="/">
        <span aria-hidden="true" className="brand-mark">
          <i />
          <i />
          <i />
        </span>
        <span className="brand-word">
          applyx<span>ai</span>
        </span>
      </Link>

      <div className="auth-layout">
        <section aria-label="ApplyX AI principles" className="auth-aside">
          <div className="auth-glow" />
          <p className="eyebrow">
            <span /> Your next move, with more clarity
          </p>
          <h2>Bring your experience into focus.</h2>
          <p>
            Keep roles, applications, and career materials together in a private
            workspace built around your decisions.
          </p>
          <div className="auth-aside-note">
            <span aria-hidden="true">✳</span>
            <span>Evidence first. Your judgment always.</span>
          </div>
        </section>
        <AuthForm mode={mode} nextPath={nextPath} />
      </div>

      <Link className="auth-back-link" href="/">
        <span aria-hidden="true">←</span> Back to ApplyX AI
      </Link>
    </main>
  );
}
