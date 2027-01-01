import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { InviteAcceptPage } from "./InviteAcceptPage";

describe("InviteAcceptPage", () => {
  it("explains when an invitation token is missing or malformed", () => {
    render(<InviteAcceptPage token={null} />);
    expect(screen.getByRole("heading", { name: "Accept workspace invitation" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/missing a valid token/i);
  });

  it("requires secure sign-in before accepting a valid invitation", () => {
    render(<InviteAcceptPage token={"A".repeat(43)} />);
    expect(screen.getByText(/bound to the recipient email/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue to secure sign-in" })).toBeEnabled();
  });
});
