import { useState } from "react";
import "./PublicHome.css";

const capabilities = [
  {
    number: "01",
    title: "Quantitative research",
    text: "A governed research lifecycle for market data, hypotheses, signal evaluation, strategy validation and evidence.",
  },
  {
    number: "02",
    title: "AI-assisted intelligence",
    text: "Structured analyst perspectives, critical review and traceable research designed to make uncertainty visible.",
  },
  {
    number: "03",
    title: "Strategy engineering",
    text: "Strategy development, reproducible backtesting, walk-forward evaluation and performance diagnostics.",
  },
  {
    number: "04",
    title: "Risk & execution governance",
    text: "Risk controls, approvals, portfolio oversight and execution workflows with clear boundaries between paper and live activity.",
  },
  {
    number: "05",
    title: "Developer ecosystem",
    text: "A planned integration surface for APIs, data feeds, SDKs, webhooks and commerce connections.",
  },
  {
    number: "06",
    title: "Operational control",
    text: "A unified application direction for module delivery, knowledge, notices, approvals and environment governance.",
  },
];

const products = [
  {
    title: "ODEI Quant Platform",
    tag: "CORE APPLICATION",
    text: "The workspace for research, module operations, governance and platform administration.",
    href: "/#/dashboard",
    action: "Enter platform",
  },
  {
    title: "Quant Research",
    tag: "RESEARCH",
    text: "Research workflows spanning data quality, hypothesis evaluation, strategy testing and evidence.",
    href: "/#/modules",
    action: "Explore research",
  },
  {
    title: "Developer Platform",
    tag: "INTEGRATIONS",
    text: "The ecosystem direction for developer access, integrations and commerce capabilities.",
    href: "/#/integrations",
    action: "Developer workspace",
  },
];

export function PublicHome() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="public-home">
      <header className="public-nav">
        <a className="public-brand" href="/" aria-label="ODEI Quant home">
          <span className="public-brand-mark">OQ</span>
          <span>
            <strong>ODEI QUANT</strong>
            <small>QUANTITATIVE INTELLIGENCE</small>
          </span>
        </a>
        <nav
          id="public-navigation"
          className={menuOpen ? "public-nav-links is-open" : "public-nav-links"}
          aria-label="Public navigation"
          onClick={(event) => {
            if (event.target instanceof Element && event.target.closest("a")) setMenuOpen(false);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && event.target instanceof Element && event.target.closest("a")) {
              setMenuOpen(false);
            }
          }}
        >
          <a href="#ecosystem">Ecosystem</a>
          <a href="#capabilities">Capabilities</a>
          <a href="#research">Research</a>
          <a href="#community">Community</a>
        </nav>
        <button
          className="public-menu-toggle"
          type="button"
          aria-label={menuOpen ? "Close public navigation" : "Open public navigation"}
          aria-expanded={menuOpen}
          aria-controls="public-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span aria-hidden="true">{menuOpen ? "×" : "☰"}</span>
        </button>
        <a className="public-nav-cta" href="/#/dashboard">
          Sign in <span aria-hidden="true">↗</span>
        </a>
      </header>

      <main>
        <section className="public-hero">
          <div className="public-hero-grid" aria-hidden="true" />
          <div className="public-hero-copy">
            <div className="public-eyebrow">
              <span /> THE ODEI QUANT ECOSYSTEM
            </div>
            <h1>
              Quantitative intelligence.
              <br />
              <em>Engineered for clarity.</em>
            </h1>
            <p className="public-hero-lede">
              An evolving quantitative finance ecosystem bringing research, AI-assisted intelligence, strategy
              engineering and risk governance into one connected platform.
            </p>
            <div className="public-hero-actions">
              <a className="public-button primary" href="/#/dashboard">
                Enter the platform <span>→</span>
              </a>
              <a className="public-button secondary" href="#ecosystem">
                Explore the ecosystem
              </a>
            </div>
            <div className="public-hero-note">
              <span className="public-live-dot" /> ACTIVE DEVELOPMENT <i /> EVIDENCE-LED DELIVERY <i />{" "}
              RISK-AWARE DESIGN
            </div>
          </div>
          <div className="public-hero-visual" aria-hidden="true">
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <div className="orbit orbit-three" />
            <div className="core-glow" />
            <div className="core-monogram">
              OQ<span>◆</span>
            </div>
            <div className="visual-label label-top">
              RESEARCH ENGINE <b>01</b>
            </div>
            <div className="visual-label label-right">
              RISK LAYER <b>02</b>
            </div>
            <div className="visual-label label-bottom">
              EXECUTION CONTROL <b>03</b>
            </div>
          </div>
        </section>

        <section className="public-trust-strip" aria-label="Platform principles">
          <span>RESEARCH BEFORE EXECUTION</span>
          <i />
          <span>MEASURABLE EVIDENCE</span>
          <i />
          <span>GOVERNED ACCESS</span>
          <i />
          <span>NO GUARANTEED-RETURN CLAIMS</span>
        </section>

        <section className="public-section ecosystem-section" id="ecosystem">
          <div className="public-section-heading">
            <div>
              <div className="public-eyebrow">ONE CONNECTED DIRECTION</div>
              <h2>
                A connected ecosystem.
                <br />
                <em>Purpose-built components.</em>
              </h2>
            </div>
            <p>
              ODEI Quant is being developed as a cohesive environment: public knowledge and discovery on the
              outside, governed operational workflows inside.
            </p>
          </div>
          <div className="public-product-grid">
            {products.map((product) => (
              <article className="public-product-card" key={product.title}>
                <div className="public-card-top">
                  <span>{product.tag}</span>
                  <b>↗</b>
                </div>
                <h3>{product.title}</h3>
                <p>{product.text}</p>
                <a href={product.href}>
                  {product.action} <span>→</span>
                </a>
              </article>
            ))}
          </div>
        </section>

        <section className="public-section capability-section" id="capabilities">
          <div className="public-section-heading">
            <div>
              <div className="public-eyebrow">PLATFORM CAPABILITIES</div>
              <h2>
                From research to
                <br />
                <em>responsible operations.</em>
              </h2>
            </div>
            <p>
              Capabilities are presented as an engineering roadmap, not as claims that every integration or
              workflow is already production-ready.
            </p>
          </div>
          <div className="public-capability-grid">
            {capabilities.map((item) => (
              <article className="public-capability" key={item.number}>
                <span>{item.number}</span>
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
                <b>↗</b>
              </article>
            ))}
          </div>
        </section>

        <section className="public-research-band" id="research">
          <div className="research-art" aria-hidden="true">
            <div className="research-line line-a" />
            <div className="research-line line-b" />
            <div className="research-line line-c" />
            <div className="research-cross">+</div>
          </div>
          <div className="research-copy">
            <div className="public-eyebrow">RESEARCH WITH TRACEABILITY</div>
            <h2>
              Every result should
              <br />
              <em>carry its evidence.</em>
            </h2>
            <p>
              Research quality depends on reproducibility, realistic costs, independent validation and
              transparent limitations. ODEI Quant's direction is to make those foundations part of the
              workflow.
            </p>
            <a className="public-text-link" href="/#/knowledge-base">
              Explore knowledge & evidence <span>→</span>
            </a>
          </div>
        </section>

        <section className="public-section community-section" id="community">
          <div>
            <div className="public-eyebrow">FOLLOW THE BUILD</div>
            <h2>
              Build in the open.
              <br />
              <em>Grow the community.</em>
            </h2>
            <p>
              Follow engineering progress, research notes, product direction and community updates through
              ODEI Quant's official channels.
            </p>
          </div>
          <div className="public-community-links">
            <a href="https://t.me/+Udwu1KmAKqA0YmM0" target="_blank" rel="noopener noreferrer">
              <span>TELEGRAM ANNOUNCEMENTS</span>
              <b>↗</b>
            </a>
            <a href="https://t.me/+3uPmaDiI_iEzNjk0" target="_blank" rel="noopener noreferrer">
              <span>COMMUNITY CHAT</span>
              <b>↗</b>
            </a>
            <a href="https://www.youtube.com/@ODEIQuant" target="_blank" rel="noopener noreferrer">
              <span>YOUTUBE</span>
              <b>↗</b>
            </a>
            <a
              href="https://github.com/helloinnovators5/ODEIQuant-"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>GITHUB REPOSITORY</span>
              <b>↗</b>
            </a>
          </div>
        </section>

        <section className="public-final-cta">
          <div className="public-eyebrow">THE OPERATIONAL WORKSPACE</div>
          <h2>Step inside ODEI Quant.</h2>
          <p>Access the platform dashboard and its authenticated ecosystem workspaces.</p>
          <a className="public-button primary" href="/#/dashboard">
            Open platform <span>→</span>
          </a>
        </section>
      </main>

      <footer className="public-footer">
        <a className="public-brand" href="/">
          <span className="public-brand-mark">OQ</span>
          <span>
            <strong>ODEI QUANT</strong>
            <small>QUANTITATIVE INTELLIGENCE</small>
          </span>
        </a>
        <span>© {new Date().getFullYear()} ODEI QUANT · OIPTECH</span>
        <a href="/#/dashboard">Platform sign in ↗</a>
      </footer>
    </div>
  );
}
