import { useEffect, useMemo, useState } from "react";

type PublicKnowledgeDocument = {
  id: string;
  title: string;
  category: string;
  path: string;
  htmlPath: string;
  content: string;
};

type PublicKnowledgeIndex = {
  version: number;
  source: string;
  documents: PublicKnowledgeDocument[];
};

type IndexState = "loading" | "ready" | "unavailable";

export function KnowledgeBase({ canReadPrivate }: { canReadPrivate: boolean }) {
  const [index, setIndex] = useState<PublicKnowledgeIndex | null>(null);
  const [indexState, setIndexState] = useState<IndexState>("loading");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All categories");
  const [scope, setScope] = useState<"public" | "internal">("public");
  const [privateState, setPrivateState] = useState<"locked" | "not-connected">(
    canReadPrivate ? "not-connected" : "locked",
  );

  useEffect(() => {
    let active = true;
    fetch("/knowledge-base/public-index.json", {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Public knowledge index is unavailable.");
        const payload = (await response.json()) as PublicKnowledgeIndex;
        if (
          payload.version !== 1 ||
          !Array.isArray(payload.documents) ||
          payload.documents.some(
            (item) =>
              typeof item.title !== "string" ||
              typeof item.content !== "string" ||
              typeof item.htmlPath !== "string" ||
              !item.htmlPath.startsWith("/docs/"),
          )
        ) {
          throw new Error("Public knowledge index failed validation.");
        }
        if (active) {
          setIndex(payload);
          setIndexState("ready");
        }
      })
      .catch(() => {
        if (active) setIndexState("unavailable");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setPrivateState(canReadPrivate ? "not-connected" : "locked");
  }, [canReadPrivate]);

  const categories = useMemo(
    () => ["All categories", ...new Set((index?.documents ?? []).map((item) => item.category))],
    [index],
  );
  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return (index?.documents ?? [])
      .filter((document) => category === "All categories" || document.category === category)
      .map((document) => {
        const title = document.title.toLowerCase();
        const body = document.content.toLowerCase();
        const score = !normalized
          ? 1
          : (title.includes(normalized) ? 8 : 0) +
            (document.category.toLowerCase().includes(normalized) ? 4 : 0) +
            (body.includes(normalized) ? Math.min(5, body.split(normalized).length - 1) : 0);
        return { document, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score || a.document.title.localeCompare(b.document.title))
      .map((item) => item.document);
  }, [index, query, category]);

  return (
    <section className="page-content knowledge-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">PLATFORM CONTROL PLANE · KNOWLEDGE INTELLIGENCE</div>
          <h1>Autonomous Knowledge Base</h1>
          <p>
            One governed discovery layer for public product knowledge and permission-controlled internal
            knowledge.
          </p>
        </div>
        <span className="subtle-tag">Repository-synced · Evidence-linked</span>
      </div>

      <div className="knowledge-hero">
        <div className="knowledge-hero-icon" aria-hidden="true">
          ⌕
        </div>
        <div>
          <strong>Search ODEI Quant knowledge</strong>
          <p>
            Search approved documentation, find the source page and follow the evidence. Internal sources are
            never bundled into the public index.
          </p>
        </div>
      </div>

      <div className="knowledge-scope-tabs" role="tablist" aria-label="Knowledge scope">
        <button
          type="button"
          role="tab"
          aria-selected={scope === "public"}
          className={scope === "public" ? "active" : ""}
          onClick={() => setScope("public")}
        >
          Public knowledge
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={scope === "internal"}
          className={scope === "internal" ? "active" : ""}
          onClick={() => setScope("internal")}
        >
          Private / internal
          <span>{canReadPrivate ? "Restricted" : "🔒"}</span>
        </button>
      </div>

      {scope === "public" ? (
        <>
          <div className="knowledge-metrics">
            <div className="metric-card">
              <div className="metric-top">
                <span>Indexed public sources</span>
                <i>▤</i>
              </div>
              <strong>{indexState === "ready" ? (index?.documents.length ?? 0) : "—"}</strong>
              <small>Explicitly public-classified documents only</small>
            </div>
            <div className="metric-card">
              <div className="metric-top">
                <span>Index status</span>
                <i>↻</i>
              </div>
              <strong>
                {indexState === "ready" ? "Ready" : indexState === "loading" ? "Syncing" : "Unavailable"}
              </strong>
              <small>Regenerated during the Vite production build</small>
            </div>
            <div className="metric-card">
              <div className="metric-top">
                <span>Search mode</span>
                <i>⌕</i>
              </div>
              <strong>Full text</strong>
              <small>Title, category and indexed content</small>
            </div>
          </div>

          <div className="filter-row knowledge-filter">
            <input
              aria-label="Search public knowledge"
              placeholder="Search concepts, modules, workflows or terms…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <select
              aria-label="Filter knowledge category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              {categories.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <span className="result-count">{results.length} results</span>
          </div>

          {indexState === "loading" ? (
            <div className="panel empty-state">
              <strong>Loading the public knowledge index</strong>
              <p>Reading the build-generated, public-only index.</p>
            </div>
          ) : indexState === "unavailable" ? (
            <div className="panel empty-state" role="alert">
              <strong>Public knowledge index unavailable</strong>
              <p>
                The index could not be loaded or did not pass schema validation. Rebuild and deploy the
                documentation bundle to restore it.
              </p>
            </div>
          ) : results.length === 0 ? (
            <div className="panel empty-state">
              <strong>No matching public documents</strong>
              <p>Try a broader phrase or choose another category.</p>
            </div>
          ) : (
            <div className="knowledge-results">
              {results.map((document) => (
                <article className="panel knowledge-result" key={document.id}>
                  <div className="knowledge-result-top">
                    <span className="subtle-tag">{document.category}</span>
                    <span className="knowledge-source-type">PUBLIC SOURCE</span>
                  </div>
                  <h2>{document.title}</h2>
                  <p>
                    {document.content.slice(0, 360)}
                    {document.content.length > 360 ? "…" : ""}
                  </p>
                  <div className="knowledge-result-actions">
                    <a href={document.htmlPath} target="_blank" rel="noopener noreferrer">
                      Open source document ↗
                    </a>
                    <span>{document.path}</span>
                  </div>
                </article>
              ))}
            </div>
          )}

          <div className="panel knowledge-boundary">
            <strong>Indexing boundary</strong>
            <p>
              Only documents explicitly classified as Public Documentation are included. Documents without an
              approved public classification are excluded by default.
            </p>
          </div>
        </>
      ) : (
        <div className="panel knowledge-private-state">
          <div className="empty-icon">🔐</div>
          <strong>
            {privateState === "locked"
              ? "Restricted knowledge access"
              : "Private source connector not yet provisioned"}
          </strong>
          <p>
            {privateState === "locked"
              ? "Your authenticated server permissions do not include admin:knowledge:private:read. No private document titles or content are loaded into this browser."
              : "Your account has the private-knowledge access grant, but the MongoDB-backed private source service and retrieval API are not yet connected. Private documents are intentionally not included in the public build or static index."}
          </p>
          <span className="status-pill amber">
            <i />
            {privateState === "locked" ? "ACCESS RESTRICTED" : "CONNECTOR NOT CONFIGURED"}
          </span>
        </div>
      )}
    </section>
  );
}
