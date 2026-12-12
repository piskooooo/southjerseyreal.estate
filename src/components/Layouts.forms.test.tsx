// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SitePage } from "../content/types";
import { managedContentSeeds, type ManagedPageDocument } from "../content/siteEditor";
import { ContactPage, NewsletterPage } from "./Layouts";

type TurnstileRenderOptions = Parameters<
  NonNullable<Window["turnstile"]>["render"]
>[1];

let turnstileOptions: TurnstileRenderOptions[] = [];
const fakeTurnstile = {
  render: vi.fn((_container: HTMLElement, options: TurnstileRenderOptions) => {
    turnstileOptions.push(options);
    return `widget-${turnstileOptions.length}`;
  }),
  remove: vi.fn(),
  reset: vi.fn(),
};

const contactPage: SitePage = {
  path: "/contact",
  title: "Contact",
  sections: [
    {
      id: "contact-intro",
      blocks: [
        { tag: "H1", text: "Contact Arthur" },
        { tag: "P", text: "Tell me how I can help with your South Jersey move." },
      ],
      images: [],
    },
  ],
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function completeTurnstile(token: string) {
  await waitFor(() => expect(fakeTurnstile.render).toHaveBeenCalled());
  act(() => turnstileOptions.at(-1)?.callback(token));
}

describe("public cloud forms", () => {
  it("shows a dated newsletter excerpt without requiring signup", () => {
    render(<NewsletterPage navigate={vi.fn()} />);
    expect(screen.getByRole("heading", { level: 1, name: "Weekly South Jersey real estate news" })).toBeVisible();
    const jump = screen.getByRole("link", { name: "Read a sample" });
    const email = screen.getByRole("textbox", { name: /Email/ });
    expect(jump.compareDocumentPosition(email) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(jump).toHaveAttribute("href", "#newsletter-sample");
    const sample = screen.getByRole("region", { name: /Glassboro approves/ });
    expect(sample).toHaveAttribute("id", "newsletter-sample");
    expect(sample.firstElementChild).toHaveTextContent("Excerpt · December 8, 2026");
    expect(screen.getByRole("link", { name: "42 Freeway" })).toHaveAttribute("href", "https://42freeway.com/news/heritages-dairy-store-approved-for-glassboro-at-aura-road/");
    expect(screen.getByText(/42 Freeway reported/)).toBeVisible();
    expect(screen.getByRole("textbox", { name: /Email/ })).toHaveValue("");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("hides the jump link with the sample and refuses unsafe sample links", () => {
    const content = structuredClone((managedContentSeeds.get("/newsletter") as ManagedPageDocument).newsletter!);
    content.sample!.visible = false;
    const view = render(<NewsletterPage content={content} navigate={vi.fn()} />);
    expect(screen.queryByRole("link", { name: "Read a sample" })).toBeNull();
    expect(screen.queryByText(/42 Freeway reported/)).toBeNull();
    content.sample!.visible = true;
    content.sample!.sourceUrl = "javascript:alert(1)";
    view.rerender(<NewsletterPage content={content} navigate={vi.fn()} />);
    expect(screen.queryByRole("link", { name: "42 Freeway" })).toBeNull();
  });

  beforeEach(() => {
    turnstileOptions = [];
    vi.clearAllMocks();
    window.turnstile = fakeTurnstile;
    window.history.replaceState({}, "", "/");
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("renders and submits the newsletter form only after Turnstile completes", async () => {
    const user = userEvent.setup();
    vi.mocked(fetch).mockResolvedValue(jsonResponse({
      ok: true,
      message: "Check your email to confirm your subscription.",
    }));

    render(<NewsletterPage navigate={vi.fn()} />);

    const email = screen.getByRole("textbox", { name: /Email/ });
    const consent = screen.getByRole("checkbox");
    const submit = screen.getByRole("button", { name: "Sign Up" });
    expect(email).toBeRequired();
    expect(consent).toBeRequired();
    expect(submit).toBeDisabled();
    expect(screen.getByText(/unsubscribe at any time/)).toBeVisible();

    await user.type(email, "reader@example.com");
    await user.type(screen.getByRole("textbox", { name: "Name" }), "Test Reader");
    await user.click(consent);
    await completeTurnstile("newsletter-test-token");
    expect(submit).toBeEnabled();

    await user.click(submit);
    expect(await screen.findByText(
      "Check your email to confirm your subscription.",
    )).toBeVisible();

    const [, init] = vi.mocked(fetch).mock.calls[0];
    expect(JSON.parse(String(init?.body))).toMatchObject({
      email: "reader@example.com",
      name: "Test Reader",
      consent: true,
      source: "newsletter_page",
      turnstileToken: "newsletter-test-token",
    });
    expect(submit).toBeDisabled();
    expect(fakeTurnstile.reset).toHaveBeenCalled();
  });

  it.each([
    {
      interest: "Buy a home",
      inquiryMessage: "I would like help finding a home.",
      newsletterConfirmation: undefined,
      newsletterMessage: "",
    },
    {
      interest: "Property or real estate question",
      inquiryMessage: "I have a question about researching a property.",
      newsletterConfirmation: undefined,
      newsletterMessage: "",
    },
    {
      interest: "Buy a home",
      inquiryMessage: "I would like help finding a home.",
      newsletterConfirmation: "requested",
      newsletterMessage: "Check your email to confirm your newsletter signup.",
    },
    {
      interest: "Buy a home",
      inquiryMessage: "I would like help finding a home.",
      newsletterConfirmation: "not_confirmed",
      newsletterMessage: "If you don’t receive a confirmation email, you can sign up on the Newsletter page.",
    },
  ])("submits a $interest inquiry with newsletter outcome $newsletterConfirmation", async ({ interest, inquiryMessage, newsletterConfirmation, newsletterMessage }) => {
    const user = userEvent.setup();
    vi.mocked(fetch).mockResolvedValue(jsonResponse({
      ok: true,
      message: "Thanks. Your message has been received.",
      notificationState: "sent",
      newsletterConfirmation,
    }, 201));

    render(<ContactPage page={contactPage} navigate={vi.fn()} />);

    const firstName = screen.getByRole("textbox", { name: /First Name/ });
    const lastName = screen.getByRole("textbox", { name: /Last Name/ });
    const email = screen.getByRole("textbox", { name: /Email/ });
    const phone = screen.getByRole("textbox", { name: /Phone/ });
    const message = screen.getByRole("textbox", { name: /Message/ });
    const newsletter = screen.getByRole("checkbox", { name: /also send me the weekly south jersey real estate newsletter/i });
    const submit = screen.getByRole("button", { name: "Send Message" });

    for (const control of [firstName, lastName, message]) {
      expect(control).toBeRequired();
    }
    expect(email).not.toBeRequired();
    expect(phone).not.toBeRequired();
    expect(screen.getByRole("group", { name: /How should I reply/i })).toBeVisible();
    for (const control of [email, phone]) {
      expect(control).toHaveAccessibleDescription(/email address or phone number/i);
    }
    expect(newsletter).not.toBeRequired();
    expect(newsletter).not.toBeChecked();
    expect(screen.getByText(/newsletter signup is optional and requires email confirmation/i)).toBeVisible();
    expect(submit).toBeDisabled();

    await user.type(firstName, "Test");
    await user.type(lastName, "Visitor");
    await user.type(email, "visitor@example.com");
    await user.type(phone, "856-555-0100");
    await user.selectOptions(
      screen.getByRole("combobox", { name: /What can I help with/ }),
      interest,
    );
    await user.type(message, inquiryMessage);
    if (newsletterConfirmation) await user.click(newsletter);
    await completeTurnstile("contact-test-token");
    expect(submit).toBeEnabled();

    await user.click(submit);
    const expectedMessage = ["Thanks. Your message has been received.", newsletterMessage].filter(Boolean).join(" ");
    expect(await screen.findByText(expectedMessage)).toHaveAttribute("role", "status");

    expect(fetch).toHaveBeenCalledOnce();
    const [endpoint, init] = vi.mocked(fetch).mock.calls[0];
    expect(endpoint).toEqual(expect.stringMatching(/\/functions\/v1\/contact-submit$/));
    expect(JSON.parse(String(init?.body))).toMatchObject({
      name: "Test Visitor",
      email: "visitor@example.com",
      phone: "856-555-0100",
      interest,
      message: inquiryMessage,
      newsletterOptIn: Boolean(newsletterConfirmation),
      source: "contact_page",
      turnstileToken: "contact-test-token",
    });
    expect(newsletter).not.toBeChecked();
    expect(email).not.toBeRequired();
    expect(submit).toBeDisabled();
    expect(fakeTurnstile.reset).toHaveBeenCalled();
  });

  it.each([
    ["sell", "Sell a home"], ["buy", "Buy a home"], ["both", "Buy and sell"],
    ["question", "Property or real estate question"], ["providers", "Provider directory inquiry"],
    ["advertising", "Advertising inquiry"], ["unknown", ""], ["constructor", ""],
  ])("preselects only a recognized contact topic for %s", (topic, expected) => {
    window.history.replaceState({}, "", "/contact?topic=" + topic);
    render(<ContactPage page={contactPage} navigate={vi.fn()} />);
    expect(screen.getByRole("combobox")).toHaveValue(expected);
  });

  it("updates the topic on contact history navigation while preserving the inquiry", async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, "", "/contact?topic=sell");
    render(<ContactPage page={contactPage} navigate={vi.fn()} />);
    const message = screen.getByRole("textbox", { name: /Message/ });
    await user.type(message, "Test inquiry");
    await user.selectOptions(screen.getByRole("combobox"), "Buy and sell");
    expect(screen.getByRole("combobox")).toHaveValue("Buy and sell");
    window.history.replaceState({}, "", "/contact?topic=buy");
    act(() => { window.dispatchEvent(new PopStateEvent("popstate")); });
    expect(screen.getByRole("combobox")).toHaveValue("Buy a home");
    expect(message).toHaveValue("Test inquiry");
  });

  it.each(["email", "phone"])("validates locally and submits with only %s", async (method) => {
    const user = userEvent.setup();
    vi.mocked(fetch).mockResolvedValue(jsonResponse({ ok: true, message: "Inquiry received." }));
    window.history.replaceState({}, "", "/contact?topic=buy");
    render(<ContactPage page={contactPage} navigate={vi.fn()} />);
    await user.type(screen.getByRole("textbox", { name: /First Name/ }), "Test");
    await user.type(screen.getByRole("textbox", { name: /Last Name/ }), "Visitor");
    await user.type(screen.getByRole("textbox", { name: /Message/ }), "Test inquiry");
    const email = screen.getByRole("textbox", { name: /Email/ });
    const phone = screen.getByRole("textbox", { name: /Phone/ });
    const newsletter = screen.getByRole("checkbox");
    const submit = screen.getByRole("button", { name: "Send Message" });
    await completeTurnstile("valid-token");
    await user.click(submit);
    expect(screen.getByRole("alert")).toHaveTextContent(/email address or phone number/i);
    expect(email).toHaveFocus();
    await user.type(phone, "555");
    await user.click(submit);
    expect(screen.getByRole("alert")).toHaveTextContent(/7 to 15 digits/i);
    expect(phone).toHaveFocus();
    await user.clear(phone);
    if (method === "email") {
      await user.type(email, "visitor@example.com");
    } else {
      await user.type(phone, "856-555-0100");
      await user.click(newsletter);
      expect(email).toBeRequired();
      await user.click(submit);
      await user.click(newsletter);
      expect(email).not.toBeRequired();
    }
    expect(screen.queryByRole("alert")).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
    expect(fakeTurnstile.reset).not.toHaveBeenCalled();
    await user.click(submit);
    expect(await screen.findByText("Inquiry received.")).toHaveAttribute("role", "status");
    expect(fetch).toHaveBeenCalledOnce();
    expect(JSON.parse(String(vi.mocked(fetch).mock.calls[0][1]?.body))).toMatchObject({
      email: method === "email" ? "visitor@example.com" : "",
      phone: method === "phone" ? "856-555-0100" : "",
      newsletterOptIn: false,
      interest: "Buy a home",
      sourcePath: "/contact?topic=buy",
      turnstileToken: "valid-token",
    });
  });

  it("acknowledges a redirect without claiming the URL proves subscription", () => {
    window.history.replaceState({}, "", "/newsletter?confirmed=1");

    const view = render(<NewsletterPage navigate={vi.fn()} />);

    expect(screen.getByText(
      "Thanks for following the confirmation link. You can close this page.",
    )).toHaveAttribute("role", "status");

    window.history.replaceState({}, "", "/newsletter");
    view.rerender(<NewsletterPage navigate={vi.fn()} />);
    expect(screen.getByText(
      "Thanks for following the confirmation link. You can close this page.",
    )).toHaveAttribute("role", "status");
  });

  it("deduplicates an unchanged retry but saves an edited retry as a new inquiry", async () => {
    const user = userEvent.setup();
    const received = new Map<string, Record<string, string>>();
    const requests: Record<string, string>[] = [];
    vi.mocked(fetch).mockImplementation(async (_url, init) => {
      const body = JSON.parse(String(init?.body)) as Record<string, string>;
      requests.push(body);
      if (!received.has(body.requestId)) received.set(body.requestId, body);
      if (requests.length < 3) throw new TypeError("Response lost after persistence");
      return jsonResponse({ ok: true, message: "Inquiry received." });
    });
    render(<ContactPage page={contactPage} navigate={vi.fn()} />);
    await user.type(screen.getByRole("textbox", { name: /First Name/ }), "Test");
    await user.type(screen.getByRole("textbox", { name: /Last Name/ }), "Visitor");
    await user.type(screen.getByRole("textbox", { name: /Email/ }), "visitor@example.com");
    await user.type(screen.getByRole("textbox", { name: /Phone/ }), "856-555-0100");
    await user.selectOptions(screen.getByRole("combobox", { name: /What can I help with/ }), "Buy a home");
    const message = screen.getByRole("textbox", { name: /Message/ });
    await user.type(message, "Original inquiry.");
    const submit = screen.getByRole("button", { name: "Send Message" });
    for (let attempt = 0; attempt < 2; attempt += 1) {
      if (attempt === 1) {
        await user.click(screen.getByRole("checkbox", { name: /also send me the weekly south jersey real estate newsletter/i }));
      }
      await completeTurnstile(`token-${attempt}`);
      await user.click(submit);
      await waitFor(() => expect(message).toBeEnabled());
    }
    expect(requests[1].requestId).toBe(requests[0].requestId);
    expect(requests.map((request) => request.newsletterOptIn)).toEqual([false, true]);
    expect(received.size).toBe(1);
    await user.clear(message);
    await user.type(message, "Revised inquiry with another question.");
    await completeTurnstile("token-2");
    await user.click(submit);
    expect(await screen.findByText(/^Inquiry received\./)).toBeVisible();
    expect(requests[2].requestId).not.toBe(requests[0].requestId);
    expect([...received.values()].map((body) => body.message)).toEqual([
      "Original inquiry.", "Revised inquiry with another question.",
    ]);
  });
});
