import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppErrorBoundary } from "./AppErrorBoundary";

function BrokenView(): never {
  throw new Error("sensitive internal failure detail");
}

describe("AppErrorBoundary", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows a safe recovery screen instead of an unhandled blank application", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    render(
      <AppErrorBoundary>
        <BrokenView />
      </AppErrorBoundary>,
    );

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "This view could not be displayed" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reload application" })).toBeInTheDocument();
    expect(screen.queryByText(/sensitive internal failure detail/)).not.toBeInTheDocument();
  });

  it("renders its children when no runtime error occurs", () => {
    render(
      <AppErrorBoundary>
        <p>Application ready</p>
      </AppErrorBoundary>,
    );

    expect(screen.getByText("Application ready")).toBeInTheDocument();
  });
});
