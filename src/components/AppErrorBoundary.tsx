import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = {
  children: ReactNode;
};

type State = {
  hasError: boolean;
};

/**
 * Keeps an unexpected render failure inside the application shell from leaving a blank page.
 * The error itself is deliberately not rendered: runtime exceptions can contain request data,
 * identifiers or other implementation details that should not be exposed in the UI.
 */
export class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // A production telemetry sink can be added here once the server-side reporting contract exists.
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="app-runtime-error" role="alert" aria-labelledby="app-runtime-error-title">
          <section>
            <p className="eyebrow">ODEI QUANT</p>
            <h1 id="app-runtime-error-title">This view could not be displayed</h1>
            <p>
              The application encountered an unexpected display error. Your session and server-side data have
              not been changed by this screen.
            </p>
            <button type="button" onClick={() => window.location.reload()}>
              Reload application
            </button>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}
