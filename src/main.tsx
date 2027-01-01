import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { PublicHome } from "./components/PublicHome";
import { AppErrorBoundary } from "./components/AppErrorBoundary";
import "./styles.css";

function ApplicationEntry() {
  const [showApplication, setShowApplication] = useState(() => window.location.hash.startsWith("#/"));

  useEffect(() => {
    const syncEntry = () => setShowApplication(window.location.hash.startsWith("#/"));
    window.addEventListener("hashchange", syncEntry);
    window.addEventListener("popstate", syncEntry);
    return () => {
      window.removeEventListener("hashchange", syncEntry);
      window.removeEventListener("popstate", syncEntry);
    };
  }, []);

  return showApplication ? <App /> : <PublicHome />;
}

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element #root is missing from index.html.");
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <ApplicationEntry />
    </AppErrorBoundary>
  </React.StrictMode>,
);
