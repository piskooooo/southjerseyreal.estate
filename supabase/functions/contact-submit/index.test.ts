import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ContactNotificationWork } from "./render.ts";

const { rpc, send } = vi.hoisted(() => ({ rpc: vi.fn(), send: vi.fn() }));

vi.mock("npm:@supabase/supabase-js@2.110.6", () => ({
  createClient: () => ({ rpc }),
}));

vi.mock("./brevo.ts", async (importOriginal) => ({
  ...await importOriginal<typeof import("./brevo.ts")>(),
  BrevoTransactionalClient: class {
    sendContactNotification = send;
  },
}));

const now = new Date("2026-09-05T03:00:00Z");
const inquiryId = "10000000-0000-4000-8000-000000000001";
const notificationKey = "20000000-0000-4000-8000-000000000001";
const configuration: Record<string, string> = {
  CONTACT_NOTIFICATION_CRON_SECRET: "local-test-cron-secret",
  CONTACT_NOTIFICATION_FROM_NAME: "Local test",
  CONTACT_NOTIFICATION_FROM_EMAIL: "sender@example.com",
  CONTACT_NOTIFICATION_TO_EMAIL: "recipient@example.com",
  SUPABASE_URL: "https://test-project.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "local-test-key",
  BREVO_API_KEY: "local-test-key",
};

function notification(overrides: Partial<ContactNotificationWork> = {}) {
  return {
    inquiryId,
    notificationKey,
    name: "Local test visitor",
    email: "visitor@example.com",
    phone: "555-0100",
    interest: "Buying",
    message: "Local notification regression test",
    sourcePath: "/contact",
    createdAt: new Date(now.getTime() - 60 * 60_000).toISOString(),
    firstAttemptAt: now.toISOString(),
    attemptCount: 1,
    ...overrides,
  } satisfies ContactNotificationWork;
}

describe("contact request and notification safety", () => {
  let handleRequest: (request: Request) => Promise<Response>;
  let environment: Record<string, string>;
  let expectedFetchCalls: number;

  beforeEach(async () => {
    vi.resetModules();
    vi.useFakeTimers();
    vi.setSystemTime(now);
    environment = { ...configuration };
    expectedFetchCalls = 0;
    rpc.mockReset();
    send.mockReset().mockResolvedValue({ messageId: "<local-test@example.com>", duplicate: false });
    vi.stubGlobal("fetch", vi.fn(() => { throw new Error("Unexpected external request in local test."); }));
    vi.stubGlobal("Deno", {
      env: { get: (name: string) => environment[name] },
      serve: (handler: typeof handleRequest) => { handleRequest = handler; },
    });
    await import("./index.ts");
  });

  afterEach(() => {
    expect(fetch).toHaveBeenCalledTimes(expectedFetchCalls);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it.each([
    ["https://southjerseyreal.estate", 204],
    ["https://arthurpisko.realtor", 403],
    ["https://unrelated.example", 403],
  ])("uses the deployed default origin policy for %s", async (origin, status) => {
    const response = await handleRequest(new Request("https://example.invalid/contact-submit", {
      method: "OPTIONS",
      headers: { origin },
    }));
    expect(response.status).toBe(status);
    expect(response.headers.get("access-control-allow-origin")).toBe(status === 204 ? origin : null);
    expect(rpc).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("preserves an explicitly configured origin instead of widening the defaults", async () => {
    environment.CONTACT_ALLOWED_ORIGINS = "https://arthurpisko.realtor";
    const response = await handleRequest(new Request("https://example.invalid/contact-submit", {
      method: "OPTIONS",
      headers: { origin: "https://arthurpisko.realtor" },
    }));
    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-origin")).toBe("https://arthurpisko.realtor");
  });

  it.each([
    ["southjerseyreal.estate", 201],
    ["arthurpisko.realtor", 403],
    ["unrelated.example", 403],
  ])("uses the deployed default Turnstile hostname policy for %s", async (hostname, status) => {
    environment.TURNSTILE_SECRET = "local-test-turnstile-secret";
    environment.CONTACT_AUDIT_HMAC_KEY = "local-test-hmac-key-at-least-32-characters";
    expectedFetchCalls = 1;
    vi.mocked(fetch).mockImplementation(async (url) => {
      expect(url).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
      return Response.json({ success: true, action: "turnstile-spin-v2", hostname });
    });
    rpc.mockResolvedValue({
      data: { accepted: true, created: true, inquiryId, notificationStatus: "sent" },
      error: null,
    });
    const response = await handleRequest(new Request("https://example.invalid/contact-submit", {
      method: "POST",
      headers: { origin: "https://southjerseyreal.estate", "content-type": "application/json" },
      body: JSON.stringify({
        requestId: inquiryId,
        source: "contact_page",
        name: "Local test visitor",
        email: "visitor@example.com",
        phone: "555-0100",
        interest: "Buying",
        message: "Local default hostname regression test",
        sourcePath: "/contact",
        turnstileToken: "local-test-token",
      }),
    }));
    expect(response.status).toBe(status);
    expect(rpc).toHaveBeenCalledTimes(status === 201 ? 1 : 0);
    expect(send).not.toHaveBeenCalled();
  });

  it.each([
    ["arthurpisko.realtor", "arthurpisko.realtor", 201],
    ["southjerseyreal.estate", "southjerseyreal.estate", 201],
    ["arthurpisko.realtor", "southjerseyreal.estate", 403],
  ])("binds source %s to verified hostname %s", async (host, verifiedHost, status) => {
    environment.CONTACT_ALLOWED_ORIGINS = "https://arthurpisko.realtor,https://southjerseyreal.estate";
    environment.TURNSTILE_EXPECTED_HOSTNAMES = "arthurpisko.realtor,southjerseyreal.estate";
    environment.TURNSTILE_SECRET = "local-test-secret";
    environment.CONTACT_AUDIT_HMAC_KEY = "local-test-hmac-key-at-least-32-characters";
    expectedFetchCalls = 1;
    vi.mocked(fetch).mockResolvedValue(Response.json({ success: true, action: "turnstile-spin-v2", hostname: verifiedHost }));
    rpc.mockResolvedValue({ data: { accepted: true, created: true, inquiryId, notificationStatus: "sent" }, error: null });
    const response = await handleRequest(new Request("https://example.invalid/contact-submit", {
      method: "POST", headers: { origin: `https://${host}`, "content-type": "application/json" },
      body: JSON.stringify({ requestId: inquiryId, source: "contact_page", sourceOrigin: "https://spoof.example", name: "Test", email: "test@example.com", phone: "555-0100", interest: "Buying", message: "Test", sourcePath: "/", turnstileToken: "test-token" }),
    }));
    expect(response.status).toBe(status);
    if (status === 201) expect(rpc).toHaveBeenCalledWith("begin_contact_inquiry_from_site", expect.objectContaining({ p_source_origin: `https://${host}` }));
    else expect(rpc).not.toHaveBeenCalled();
  });

  const brevoDoiEndpoint = "https://api.brevo.com/v3/contacts/doubleOptinConfirmation";

  function newsletterInquiry(
    input: Record<string, unknown> = {},
    origin = "https://southjerseyreal.estate",
    verified = true,
  ) {
    Object.assign(environment, {
      CONTACT_AUDIT_HMAC_KEY: "local-test-contact-hmac-key-at-least-32-characters",
      NEWSLETTER_AUDIT_HMAC_KEY: "local-test-newsletter-hmac-key-at-least-32-characters",
      TURNSTILE_SECRET: "local-test-turnstile-secret",
      BREVO_NEWSLETTER_LIST_ID: "42",
      BREVO_DOI_TEMPLATE_ID: "73",
      BREVO_DOI_REDIRECT_URL: "https://southjerseyreal.estate/newsletter?confirmed=1",
    });
    expectedFetchCalls = 1;
    vi.mocked(fetch).mockImplementationOnce(async (url) => {
      expect(url).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
      return Response.json({ success: verified, action: "turnstile-spin-v2", hostname: new URL(origin).hostname });
    });

    return new Request("https://example.invalid/contact-submit", {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({
        requestId: inquiryId,
        source: "contact_page",
        name: "Local test visitor",
        email: "Visitor@example.com",
        phone: "856-555-0100",
        interest: "Buying",
        message: "Local inquiry opt-in regression test",
        sourcePath: "/contact",
        turnstileToken: "local-test-token",
        ...input,
      }),
    });
  }

  function mockAcceptedInquiry(created = true) {
    rpc.mockResolvedValueOnce({
      data: { accepted: true, created, inquiryId, notificationStatus: "sent" },
      error: null,
    });
  }

  it("requests the existing Brevo confirmation with only the opted-in inquiry email", async () => {
    const request = newsletterInquiry({ phone: "", newsletterOptIn: true });
    mockAcceptedInquiry();
    rpc.mockResolvedValue({ data: true, error: null });
    expectedFetchCalls = 2;
    vi.mocked(fetch).mockImplementationOnce(async (url, init) => {
      expect(url).toBe(brevoDoiEndpoint);
      expect(init?.method).toBe("POST");
      expect(new Headers(init?.headers).get("api-key")).toBe(configuration.BREVO_API_KEY);
      expect(JSON.parse(String(init?.body))).toEqual({
        email: "visitor@example.com",
        includeListIds: [42],
        redirectionUrl: "https://southjerseyreal.estate/newsletter?confirmed=1",
        templateId: 73,
      });
      return new Response(null, { status: 201 });
    });

    const response = await handleRequest(request);

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ ok: true, notificationState: "sent", newsletterConfirmation: "requested" });
    expect(rpc.mock.calls.map(([name]) => name)).toEqual([
      "begin_contact_inquiry_from_site",
      "begin_newsletter_signup_request",
      "complete_newsletter_signup_request",
    ]);
    const [, claim] = rpc.mock.calls[1];
    expect(claim.p_source).toBe("contact_page");
    const newsletterHash = createHmac("sha256", environment.NEWSLETTER_AUDIT_HMAC_KEY)
      .update("visitor@example.com")
      .digest("hex");
    expect(claim.p_email_hash).toBe(newsletterHash);
    expect(claim.p_email_hash).not.toBe(rpc.mock.calls[0][1].p_email_hash);
    expect(rpc.mock.calls[2][1]).toMatchObject({
      p_email_hash: claim.p_email_hash,
      p_attempt_id: claim.p_attempt_id,
      p_provider_status: "confirmation_requested",
    });
  });

  it("accepts a regional phone-only request without a newsletter operation", async () => {
    const request = newsletterInquiry({ email: "", phone: "+1 (856) 555-0100" });
    mockAcceptedInquiry();
    const response = await handleRequest(request);
    expect(response.status).toBe(201);
    expect(await response.json()).not.toHaveProperty("newsletterConfirmation");
    expect(rpc).toHaveBeenCalledOnce();
    expect(rpc).toHaveBeenCalledWith("begin_contact_inquiry_from_site", expect.objectContaining({
      p_email: null,
      p_phone: "+1 (856) 555-0100",
      p_source_origin: "https://southjerseyreal.estate",
      p_email_hash: createHmac("sha256", environment.CONTACT_AUDIT_HMAC_KEY)
        .update("contact-phone:v1\0" + "8565550100").digest("hex"),
    }));
  });

  it("rejects a regional phone-only newsletter request before processing the inquiry", async () => {
    const request = newsletterInquiry({ newsletterOptIn: true, email: "" });
    expectedFetchCalls = 0;
    const response = await handleRequest(request);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "invalid_email" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([undefined, false, "true"])("skips the newsletter confirmation for opt-in %j", async (newsletterOptIn) => {
    const request = newsletterInquiry({ newsletterOptIn });
    mockAcceptedInquiry();

    const response = await handleRequest(request);

    expect(response.status).toBe(201);
    expect(await response.json()).not.toHaveProperty("newsletterConfirmation");
    expect(rpc.mock.calls.map(([name]) => name)).toEqual(["begin_contact_inquiry_from_site"]);
  });

  it("keeps the explicitly allowed personal-site inquiry separate from the newsletter", async () => {
    const origin = "https://arthurpisko.realtor";
    environment.CONTACT_ALLOWED_ORIGINS = origin;
    environment.TURNSTILE_EXPECTED_HOSTNAMES = new URL(origin).hostname;
    const request = newsletterInquiry({ newsletterOptIn: true }, origin);
    mockAcceptedInquiry();

    const response = await handleRequest(request);

    expect(response.status).toBe(201);
    expect(await response.json()).not.toHaveProperty("newsletterConfirmation");
    expect(rpc.mock.calls.map(([name]) => name)).toEqual(["begin_contact_inquiry_from_site"]);
  });

  it.each([
    ["Visitor@example.com", "", "contact-email:v1\0visitor@example.com"],
    ["", "(856) 555-0100", "contact-phone:v1\0" + "8565550100"],
    [" ", "+1 856.555.0100", "contact-phone:v1\0" + "8565550100"],
  ])("persists personal inquiries with one method and a stable HMAC %#", async (email, phone, key) => {
    const origin = "https://arthurpisko.realtor";
    environment.CONTACT_ALLOWED_ORIGINS = origin;
    environment.TURNSTILE_EXPECTED_HOSTNAMES = new URL(origin).hostname;
    const request = newsletterInquiry({ email, phone, newsletterOptIn: true }, origin);
    mockAcceptedInquiry();

    const response = await handleRequest(request);

    expect(response.status).toBe(201);
    expect(await response.json()).not.toHaveProperty("newsletterConfirmation");
    expect(rpc).toHaveBeenCalledOnce();
    expect(rpc).toHaveBeenCalledWith("begin_contact_inquiry_from_site", expect.objectContaining({
      p_email: email.trim().toLowerCase() || null,
      p_phone: phone || null,
      p_source_origin: origin,
      p_email_hash: createHmac("sha256", environment.CONTACT_AUDIT_HMAC_KEY)
        .update(key).digest("hex"),
    }));
  });

  it("rejects a one-method inquiry with a mismatched Turnstile hostname", async () => {
    const origin = "https://arthurpisko.realtor";
    environment.CONTACT_ALLOWED_ORIGINS = origin;
    environment.TURNSTILE_EXPECTED_HOSTNAMES = "arthurpisko.realtor,southjerseyreal.estate";
    const request = newsletterInquiry({ phone: "" }, origin);
    vi.mocked(fetch).mockReset().mockResolvedValueOnce(Response.json({
      success: true, action: "turnstile-spin-v2", hostname: "southjerseyreal.estate",
    }));
    expect((await handleRequest(request)).status).toBe(403);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("does not send a confirmation when the inquiry request is replayed", async () => {
    const request = newsletterInquiry({ newsletterOptIn: true, email: "different@example.com" });
    mockAcceptedInquiry(false);

    const response = await handleRequest(request);

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, newsletterConfirmation: "not_confirmed" });
    expect(rpc.mock.calls.map(([name]) => name)).toEqual(["begin_contact_inquiry_from_site"]);
  });

  it("keeps the inquiry successful when Brevo rejects newsletter confirmation", async () => {
    const request = newsletterInquiry({ newsletterOptIn: true });
    mockAcceptedInquiry();
    rpc.mockResolvedValue({ data: true, error: null });
    expectedFetchCalls = 2;
    vi.mocked(fetch).mockImplementationOnce(async (url) => {
      expect(url).toBe(brevoDoiEndpoint);
      return Response.json({ code: "service_unavailable" }, { status: 503 });
    });

    const response = await handleRequest(request);

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ ok: true, notificationState: "sent", newsletterConfirmation: "not_confirmed" });
    expect(rpc).toHaveBeenCalledWith("complete_newsletter_signup_request", expect.objectContaining({
      p_provider_status: "provider_error",
      p_provider_code: "service_unavailable",
    }));
  });

  it("skips sending while the same email is in the newsletter audit cooldown", async () => {
    const request = newsletterInquiry({ newsletterOptIn: true });
    mockAcceptedInquiry();
    rpc.mockResolvedValueOnce({ data: false, error: null });

    const response = await handleRequest(request);

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ ok: true, newsletterConfirmation: "not_confirmed" });
    expect(rpc.mock.calls.map(([name]) => name)).toEqual([
      "begin_contact_inquiry_from_site",
      "begin_newsletter_signup_request",
    ]);
  });

  it("skips the newsletter confirmation when Turnstile rejects the inquiry", async () => {
    const request = newsletterInquiry({ newsletterOptIn: true }, undefined, false);

    expect((await handleRequest(request)).status).toBe(403);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("skips the newsletter confirmation when the inquiry is rate limited", async () => {
    const request = newsletterInquiry({ newsletterOptIn: true });
    rpc.mockResolvedValueOnce({ data: { accepted: false, reason: "rate_limited" }, error: null });

    expect((await handleRequest(request)).status).toBe(429);
    expect(rpc.mock.calls.map(([name]) => name)).toEqual(["begin_contact_inquiry_from_site"]);
  });

  async function process(work: ContactNotificationWork) {
    let claimed = false;
    rpc.mockImplementation(async (name: string) => {
      if (name === "claim_contact_notification") {
        const data = claimed ? null : work;
        claimed = true;
        return { data, error: null };
      }
      return { data: true, error: null };
    });
    return handleRequest(new Request("https://example.invalid/contact-submit", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-contact-notification-secret": configuration.CONTACT_NOTIFICATION_CRON_SECRET,
      },
      body: JSON.stringify({ mode: "scheduled" }),
    }));
  }

  it.each([
    ["the 10-minute safety boundary", 10],
    ["a 31-minute outage beyond provider idempotency", 31],
  ])("does not resend after %s", async (_label, minutes) => {
    const response = await process(notification({
      attemptCount: 2,
      firstAttemptAt: new Date(now.getTime() - minutes * 60_000).toISOString(),
    }));

    expect(send).not.toHaveBeenCalled();
    expect(await response.json()).toMatchObject({ ok: true, sent: 0, manualReview: 1 });
    expect(rpc).toHaveBeenCalledWith("defer_contact_notification", expect.objectContaining({
      p_inquiry_id: inquiryId,
      p_status: "manual_review",
    }));
  });

  it("does not resend when the previous attempt time is invalid", async () => {
    await process(notification({ attemptCount: 2, firstAttemptAt: "invalid" }));

    expect(send).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledWith("defer_contact_notification", expect.objectContaining({
      p_status: "manual_review",
    }));
  });

  it("does not send a seventh attempt after a lost worker lease", async () => {
    await process(notification({ attemptCount: 7 }));

    expect(send).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledWith("defer_contact_notification", expect.objectContaining({
      p_status: "manual_review",
    }));
  });

  it("omits Reply-To and directs phone-only follow-up to the supplied phone", async () => {
    await process(notification({ email: null, sourceOrigin: "https://arthurpisko.realtor" }));
    expect(send).toHaveBeenCalledOnce();
    const input = send.mock.calls[0][0];
    expect(input).not.toHaveProperty("replyTo");
    expect(input.textContent).toContain("Phone: 555-0100");
    expect(input.textContent).toContain("Call the visitor");
    expect(input.textContent).not.toMatch(/Email:|Reply to this email/);
  });

  it("retains Reply-To when a visitor supplies only email", async () => {
    await process(notification({ phone: null, sourceOrigin: "https://arthurpisko.realtor" }));
    const input = send.mock.calls[0][0];
    expect(input.replyTo.email).toBe("visitor@example.com");
    expect(input.textContent).toContain("Reply to this email");
    expect(input.textContent).not.toContain("Phone:");
  });

  it("delivers an old inquiry that has never been attempted", async () => {
    const response = await process(notification());

    expect(send).toHaveBeenCalledOnce();
    expect(await response.json()).toMatchObject({ ok: true, sent: 1, manualReview: 0 });
  });

  it("retries within the safety window using the persisted provider key", async () => {
    await process(notification({
      attemptCount: 2,
      firstAttemptAt: new Date(now.getTime() - 9 * 60_000).toISOString(),
    }));

    expect(send).toHaveBeenCalledWith(expect.objectContaining({ idempotencyKey: notificationKey }));
    expect(rpc).toHaveBeenCalledWith("complete_contact_notification", expect.objectContaining({
      p_inquiry_id: inquiryId,
      p_provider_message_id: "<local-test@example.com>",
    }));
  });
});
