import type { ErrorComponentProps } from "@tanstack/react-router";
import { RefreshCw, TriangleAlert } from "lucide-react";

const FALLBACK_MESSAGE = "An unexpected error occurred. Try reloading the page.";

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  return FALLBACK_MESSAGE;
}

export function AppErrorComponent({ error, reset }: ErrorComponentProps) {
  return (
    <main
      className={
        "flex min-h-dvh flex-col items-center justify-center bg-canvas px-6 text-center text-fg " +
        "pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]"
      }
    >
      <div role="alert" className="flex max-w-md flex-col items-center gap-4">
        <span className="text-accent" aria-hidden="true">
          <TriangleAlert className="size-10" strokeWidth={2} />
        </span>
        <div className="space-y-2">
          <h1 className="font-serif text-2xl font-semibold leading-tight text-fg">
            Something went wrong
          </h1>
          <p className="text-sm leading-relaxed break-words text-fg-muted">
            {errorMessage(error)}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          {typeof reset === "function" ? (
            <button
              type="button"
              onClick={() => reset()}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-accent-solid px-4 text-sm font-semibold text-on-accent hover:opacity-95"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              Try again
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-4 text-sm font-semibold text-fg hover:bg-inset"
          >
            Reload page
          </button>
        </div>
      </div>
    </main>
  );
}
