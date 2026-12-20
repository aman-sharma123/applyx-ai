import Link from "next/link";

const focusAreas = [
  {
    number: "01",
    title: "Keep roles in view",
    description:
      "Save the details that matter and keep opportunities together in one calm workspace.",
    icon: "◈",
  },
  {
    number: "02",
    title: "Track the work",
    description:
      "Move from a saved role to an application and keep its progress easy to find.",
    icon: "▤",
  },
  {
    number: "03",
    title: "Bring your story forward",
    description:
      "Keep your career materials close to the roles you are considering.",
    icon: "▧",
  },
];

export default function Home() {
  return (
    <main className="marketing-shell" id="top">
      <header className="marketing-header">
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
        <nav aria-label="Main navigation" className="main-nav">
          <Link href="#workspace">The workspace</Link>
          <Link href="#principles">Our approach</Link>
        </nav>
        <div className="marketing-actions">
          <Link className="header-login" href="/login">
            Sign in
          </Link>
          <Link className="button button-primary button-header" href="/sign-up">
            Get started <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </header>

      <section aria-labelledby="hero-title" className="marketing-hero">
        <div className="hero-copy">
          <p className="eyebrow">
            <span /> A more considered career workspace
          </p>
          <h1 id="hero-title">
            Make your next move with <span>more clarity.</span>
          </h1>
          <p className="hero-description">
            Keep the roles you care about, your application progress, and your
            career materials in one private place.
          </p>
          <div className="hero-links">
            <Link className="button button-primary" href="/sign-up">
              Create your workspace <span aria-hidden="true">↗</span>
            </Link>
            <Link className="text-link" href="#workspace">
              Explore the workspace <span aria-hidden="true">↓</span>
            </Link>
          </div>
          <div className="hero-assurance">
            <span className="assurance-mark">✳</span>
            <span>Built to support your judgment, not replace it.</span>
          </div>
        </div>

        <div
          aria-label="Illustration of a career workspace"
          className="hero-art"
          role="img"
        >
          <div aria-hidden="true" className="hero-art-grid" />
          <div
            aria-hidden="true"
            className="hero-art-orbit hero-art-orbit-one"
          />
          <div
            aria-hidden="true"
            className="hero-art-orbit hero-art-orbit-two"
          />
          <div className="visual-card visual-card-back">
            <span className="visual-card-label">YOUR EXPERIENCE</span>
            <span className="visual-line visual-line-long" />
            <span className="visual-line visual-line-medium" />
            <span className="visual-line visual-line-short" />
          </div>
          <div className="visual-card visual-card-front">
            <div className="visual-card-heading">
              <span className="visual-card-label">A ROLE, IN CONTEXT</span>
              <span aria-hidden="true" className="visual-card-menu">
                •••
              </span>
            </div>
            <div className="visual-role-title">Product designer</div>
            <div className="visual-role-meta">Opportunity workspace</div>
            <div className="visual-rule" />
            <div className="visual-signal-row">
              <span className="signal-dot signal-violet" />
              <span>Role requirements</span>
              <span className="signal-trail" />
            </div>
            <div className="visual-signal-row">
              <span className="signal-dot signal-blue" />
              <span>Your experience</span>
              <span className="signal-trail signal-trail-short" />
            </div>
            <div className="visual-signal-row">
              <span className="signal-dot signal-mint" />
              <span>Next step</span>
              <span className="signal-trail signal-trail-tiny" />
            </div>
            <div className="visual-card-footer">
              <span>Keep the context close</span>
              <span aria-hidden="true">↗</span>
            </div>
          </div>
          <div className="visual-note">
            <span aria-hidden="true">✳</span>
            <span>
              <strong>Your story, in focus.</strong>
              <br />
              Your decision, always.
            </span>
          </div>
          <span aria-hidden="true" className="visual-star visual-star-one">
            ✦
          </span>
          <span aria-hidden="true" className="visual-star visual-star-two">
            ✧
          </span>
        </div>
      </section>

      <section
        aria-labelledby="workspace-title"
        className="workspace-section"
        id="workspace"
      >
        <div className="section-heading">
          <p className="eyebrow eyebrow-muted">
            One place for the moving parts
          </p>
          <h2 id="workspace-title">Keep the whole journey in view.</h2>
          <p>
            From the roles on your list to the applications you are moving
            forward.
          </p>
        </div>
        <div className="focus-grid">
          {focusAreas.map((item) => (
            <article className="focus-card" key={item.number}>
              <div className="focus-card-top">
                <span className="focus-icon" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="focus-number">{item.number}</span>
              </div>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="principles-title"
        className="principles-section"
        id="principles"
      >
        <div className="principles-copy">
          <p className="eyebrow">
            <span /> A more human standard
          </p>
          <h2 id="principles-title">Your story is more than a score.</h2>
          <p>
            Career decisions deserve context. Useful guidance should be clear,
            grounded in evidence, and open to your judgment.
          </p>
          <Link className="text-link" href="/sign-up">
            Start with your workspace <span aria-hidden="true">↗</span>
          </Link>
        </div>
        <div className="principles-list">
          <article className="principle-row">
            <span aria-hidden="true" className="principle-icon">
              ↗
            </span>
            <div>
              <h3>Evidence over guesswork</h3>
              <p>Make the reasons behind a recommendation easy to review.</p>
            </div>
          </article>
          <article className="principle-row">
            <span aria-hidden="true" className="principle-icon">
              ◎
            </span>
            <div>
              <h3>You stay in control</h3>
              <p>
                Keep, change, or ignore suggestions before they become yours.
              </p>
            </div>
          </article>
          <article className="principle-row">
            <span aria-hidden="true" className="principle-icon">
              ⌑
            </span>
            <div>
              <h3>Privacy by design</h3>
              <p>
                Your workspace is scoped to your account and your decisions.
              </p>
            </div>
          </article>
        </div>
      </section>

      <section className="closing-band">
        <div className="closing-mark" aria-hidden="true">
          ✳
        </div>
        <div>
          <p className="eyebrow">Start with a little more clarity</p>
          <h2>Make space for the work ahead.</h2>
        </div>
        <Link className="button button-light" href="/sign-up">
          Create an account <span aria-hidden="true">↗</span>
        </Link>
      </section>

      <footer className="site-footer">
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
        <p>Thoughtful tools for the work ahead.</p>
        <span className="footer-note">
          © {new Date().getFullYear()} ApplyX AI
        </span>
      </footer>
    </main>
  );
}
