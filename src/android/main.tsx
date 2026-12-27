import { Component, StrictMode, type ErrorInfo, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { AndroidShell } from "@/components/android-shell";
import "../styles.css";

interface ErrorBoundaryState {
  error: Error | null;
}

class AndroidErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("AndroidShell error:", error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <main className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-6 text-center text-fg pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div role="alert" className="flex max-w-md flex-col items-center gap-4">
            <h1 className="font-serif text-2xl font-semibold leading-tight text-fg">
              Something went wrong
            </h1>
            <p className="text-sm leading-relaxed break-words text-fg-muted">
              {this.state.error.message || "An unexpected error occurred."}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-accent-solid px-4 text-sm font-semibold text-on-accent hover:opacity-95"
            >
              Reload
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <AndroidErrorBoundary>
        <AndroidShell />
      </AndroidErrorBoundary>
    </StrictMode>,
  );
}
