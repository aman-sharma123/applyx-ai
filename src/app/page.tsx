const workflow = [
  {
    number: "01",
    title: "Understand the role",
    description:
      "Turn a long job description into the requirements that matter and the signals behind them.",
  },
  {
    number: "02",
    title: "Connect your experience",
    description:
      "See where your resume supports a requirement, where it partly does, and where it is quiet.",
  },
  {
    number: "03",
    title: "Choose your next step",
    description:
      "Get focused ideas for strengthening an application, backed by evidence you can review.",
  },
];

const principles = [
  {
    title: "Evidence over guesswork",
    description:
      "Recommendations should point back to your experience and the role, not hide behind a mystery score.",
    mark: "↗",
  },
  {
    title: "You stay in control",
    description:
      "Your career materials are yours. Keep, change, or ignore any suggestion before it becomes yours.",
    mark: "◎",
  },
  {
    title: "Privacy by design",
    description:
      "Private documents and careful data handling belong in the foundation from the start.",
    mark: "⌑",
  },
];

export default function Home() {
  return (
    <main>
      <header className="site-header">
        <a aria-label="ApplyX AI home" className="brand" href="#top">
          <span aria-hidden="true" className="brand-mark">
            <i />
            <i />
            <i />
          </span>
          <span className="brand-word">
            applyx<span>ai</span>
          </span>
        </a>
        <nav aria-label="Main navigation" className="main-nav">
          <a href="#workflow">How it works</a>
          <a href="#principles">Our principles</a>
          <a href="#privacy">Privacy</a>
        </nav>
        <a className="header-note" href="#workflow">
          A more thoughtful way forward <span>↗</span>
        </a>
      </header>

      <section aria-labelledby="hero-title" className="hero" id="top">
        <div className="hero-copy">
          <p className="eyebrow">
            <span /> Your career, with more clarity
          </p>
          <h1 id="hero-title">
            Make your next career move <em>with evidence.</em>
          </h1>
          <p className="hero-description">
            Job descriptions can be hard to read and applications can be hard to
            shape. ApplyX AI is being built to connect the role, your
            experience, and a clearer next step.
          </p>
          <div className="hero-links">
            <a className="button button-dark" href="#workflow">
              See how it works <span>↗</span>
            </a>
            <a className="text-link" href="#principles">
              What we believe <span>→</span>
            </a>
          </div>
          <div className="hero-footnote">
            <span /> Built to support your judgment, not replace it.
          </div>
        </div>

        <div
          aria-label="Illustration of an evidence-led job analysis"
          className="hero-art"
          role="img"
        >
          <div className="art-orbit art-orbit-one" />
          <div className="art-orbit art-orbit-two" />
          <div className="art-label">A clearer view of the role</div>
          <div className="analysis-card">
            <div className="analysis-card-top">
              <span>THE OPPORTUNITY</span>
              <span>•••</span>
            </div>
            <div className="role-line role-line-wide" />
            <div className="role-line role-line-short" />
            <div className="role-divider" />
            <div className="evidence-row">
              <span className="evidence-icon evidence-green">✓</span>
              <span className="evidence-copy">
                <b>Experience to highlight</b>
                <i />
              </span>
              <span className="evidence-tag">evidence</span>
            </div>
            <div className="evidence-row">
              <span className="evidence-icon evidence-amber">↗</span>
              <span className="evidence-copy">
                <b>A gap to consider</b>
                <i />
              </span>
              <span className="evidence-tag evidence-muted">review</span>
            </div>
            <div className="evidence-row evidence-row-last">
              <span className="evidence-icon evidence-blue">✳</span>
              <span className="evidence-copy">
                <b>Your next step</b>
                <i />
              </span>
              <span className="evidence-tag">yours</span>
            </div>
          </div>
          <div className="art-note">
            <b>✳</b>
            <span>
              <strong>Grounded in your experience.</strong>
              <br />
              Made for your decision.
            </span>
          </div>
          <div aria-hidden="true" className="art-stamp">
            <span>YOUR</span>
            <b>NEXT</b>
            <span>MOVE</span>
            <i>↗</i>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="workflow-title"
        className="workflow-section"
        id="workflow"
      >
        <div className="section-heading">
          <p className="eyebrow eyebrow-muted">A clearer process</p>
          <h2 id="workflow-title">From role to next step.</h2>
          <p>
            Less guesswork in the middle. More confidence in what you do next.
          </p>
        </div>
        <div className="workflow-grid">
          {workflow.map((item) => (
            <article className="workflow-card" key={item.number}>
              <span className="step-number">{item.number}</span>
              <span aria-hidden="true" className="step-arrow">
                ↗
              </span>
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
        <div className="principles-intro">
          <p className="eyebrow">
            <span /> The way we work
          </p>
          <h2 id="principles-title">Your story is more than a score.</h2>
          <p>
            Career decisions deserve context. The useful parts should be clear,
            grounded, and open to your judgment.
          </p>
          <a className="text-link" href="#privacy">
            See our privacy principles <span>→</span>
          </a>
        </div>
        <div className="principles-list">
          {principles.map((item) => (
            <article className="principle" key={item.title}>
              <span aria-hidden="true" className="principle-mark">
                {item.mark}
              </span>
              <div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="privacy-title"
        className="privacy-section"
        id="privacy"
      >
        <div aria-hidden="true" className="privacy-symbol">
          <span />
          <b>+</b>
        </div>
        <div>
          <p className="eyebrow">Private by design</p>
          <h2 id="privacy-title">Your career information deserves care.</h2>
          <p>
            ApplyX AI is being designed around private document storage, limited
            data access, and clear control over what you choose to keep.
          </p>
        </div>
        <a className="privacy-link" href="#top" aria-label="Back to top">
          ↑
        </a>
      </section>

      <footer className="site-footer">
        <a
          aria-label="ApplyX AI home"
          className="brand brand-footer"
          href="#top"
        >
          <span aria-hidden="true" className="brand-mark">
            <i />
            <i />
            <i />
          </span>
          <span className="brand-word">
            applyx<span>ai</span>
          </span>
        </a>
        <p>Thoughtful tools for the work ahead.</p>
        <span className="footer-note">
          © {new Date().getFullYear()} ApplyX AI
        </span>
      </footer>
    </main>
  );
}
