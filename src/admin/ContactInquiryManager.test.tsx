// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ContactInquiryManager, safeSourceUrl } from "./ContactInquiryManager";
const { save } = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock("./contactInquiryStore", () => ({ saveContactOutcome: save, loadContactInquiries: async () => [
  { id: "test", name: "Test", email: "", phone: "", interest: "Selling", message: "Test", sourcePath: "/", sourceOrigin: "https://arthurpisko.realtor", notificationStatus: "sent", createdAt: "2026-10-30", expiresAt: "" },
  { id: "old", name: "Old test", email: "", phone: "", interest: "", message: "Test", sourcePath: "/contact", sourceOrigin: "", notificationStatus: "pending", createdAt: "2026-10-29", expiresAt: "" },
  { id: "call", name: "Call test", email: "", phone: "+1 (856) 555-0100", interest: "Selling", message: "Test", sourcePath: "/contact?topic=sell", sourceOrigin: "https://southjerseyreal.estate", notificationStatus: "pending", createdAt: "2026-10-29", expiresAt: "" },
  { id: "email", name: "Email test", email: "visitor@example.com", phone: "", interest: "Buying", message: "Test", sourcePath: "/contact?topic=buy", sourceOrigin: "https://southjerseyreal.estate", notificationStatus: "pending", createdAt: "2026-10-29", expiresAt: "" },
] }));
afterEach(() => { cleanup(); save.mockReset(); });
describe("contact source and notification evidence", () => {
  it("links only the supplied reply method and preserves the regional source topic", async () => {
    render(<ContactInquiryManager />);
    const call = within((await screen.findByRole("heading", { name: "Call test" })).closest("article")!);
    expect(call.getByText("No email supplied")).toBeTruthy();
    expect(call.getAllByRole("link").map(link => link.getAttribute("href"))).toEqual([
      "tel:+18565550100", "https://southjerseyreal.estate/contact?topic=sell",
    ]);
    const email = within(screen.getByRole("heading", { name: "Email test" }).closest("article")!);
    expect(email.getByText("No phone supplied")).toBeTruthy();
    expect(email.getAllByRole("link").map(link => link.getAttribute("href"))).toEqual([
      "mailto:visitor@example.com", "https://southjerseyreal.estate/contact?topic=buy",
    ]);
  });
  it("saves an explicit outcome and shows failures without claiming success", async () => {
    save.mockRejectedValueOnce(new Error("Unable to save"));
    render(<ContactInquiryManager />);
    const user = userEvent.setup();
    await user.selectOptions(await screen.findByLabelText("Outcome for Test"), "qualified");
    await user.click(screen.getByRole("button", { name: "Save outcome for Test" }));
    expect(await screen.findByText("Unable to save")).toBeTruthy();
    save.mockResolvedValueOnce(undefined);
    await user.click(screen.getByRole("button", { name: "Save outcome for Test" }));
    expect(await screen.findByText("Outcome saved.")).toBeTruthy();
    expect(save).toHaveBeenLastCalledWith("test", "qualified");
  });
  it.each(["//evil.example", "/\\evil.example", "javascript:alert(1)"])("does not link unsafe source %s", path => {
    expect(safeSourceUrl(path, "https://arthurpisko.realtor")).toBe("");
  });
  it("does not link an unapproved origin", () => {
    expect(safeSourceUrl("/", "https://evil.example")).toBe("");
  });
  it("links to the recorded site and distinguishes provider acceptance from receipt", async () => {
    render(<ContactInquiryManager />);
    const link = await screen.findByRole("link", { name: "https://arthurpisko.realtor/" });
    expect(link.getAttribute("href")).toBe("https://arthurpisko.realtor/");
    expect(screen.getByText(/Accepted by email provider/)).toBeTruthy();
    expect(screen.getByText(/Website not recorded/)).toBeTruthy();
    expect(screen.queryByRole("link", { name: "/contact" })).toBeNull();
  });
});
