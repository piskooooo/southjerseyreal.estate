import { createClient } from "npm:@supabase/supabase-js@2.110.6";
import {
  NewsletterConfigurationError as ConfigurationError,
  newsletterEnv as env,
  requestNewsletterConfirmation,
} from "../_shared/newsletter-confirmation.ts";
import {
  MAX_NEWSLETTER_REQUEST_BYTES,
  NEWSLETTER_TURNSTILE_ACTION,
  type NewsletterRequestBody,
  validateNewsletterRequest,
} from "./validation.ts";

const TURNSTILE_SITEVERIFY_ENDPOINT =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const SUCCESS_MESSAGE = "Check your email to confirm your subscription.";
const DEFAULT_ALLOWED_ORIGINS = [
  "https://southjerseyreal-estate.pages.dev",
  "https://southjerseyreal.estate",
  "https://www.southjerseyreal.estate",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
];
const DEFAULT_EXPECTED_HOSTNAMES = [
  "southjerseyreal-estate.pages.dev",
  "southjerseyreal.estate",
  "www.southjerseyreal.estate",
  "localhost",
  "127.0.0.1",
];

type TurnstileResult = {
  success?: boolean;
  action?: string;
  hostname?: string;
  "error-codes"?: string[];
};

function commaSeparatedEnv(name: string, fallback: string[]): Set<string> {
  const configured = Deno.env.get(name)?.split(",") ?? fallback;
  return new Set(configured.map((value) => value.trim()).filter(Boolean));
}

function getSupabaseSecretKey(): string {
  const legacyKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim();
  if (legacyKey) return legacyKey;

  const encodedKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (encodedKeys) {
    try {
      const keys = JSON.parse(encodedKeys) as Record<string, unknown>;
      const defaultKey = keys.default;
      if (typeof defaultKey === "string" && defaultKey) return defaultKey;
      const firstKey = Object.values(keys).find((value) =>
        typeof value === "string" && value
      );
      if (typeof firstKey === "string") return firstKey;
    } catch {
      throw new ConfigurationError("SUPABASE_SECRET_KEYS is not valid JSON.");
    }
  }
  throw new ConfigurationError("Missing a Supabase secret key.");
}

function createAdminClient() {
  return createClient(env("SUPABASE_URL"), getSupabaseSecretKey(), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function corsHeaders(origin: string | null): HeadersInit {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    "Vary": "Origin",
    "X-Content-Type-Options": "nosniff",
  };
  if (origin) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function jsonResponse(
  origin: string | null,
  body: Record<string, unknown>,
  status = 200,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: corsHeaders(origin),
  });
}

function clientIp(request: Request): string | null {
  const connectingIp = request.headers.get("cf-connecting-ip")?.trim();
  if (connectingIp) return connectingIp;
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
}

async function parseRequest(request: Request): Promise<NewsletterRequestBody> {
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (
    Number.isFinite(contentLength) &&
    contentLength > MAX_NEWSLETTER_REQUEST_BYTES
  ) {
    throw new RangeError("Request body is too large.");
  }

  const text = await request.text();
  if (
    new TextEncoder().encode(text).byteLength > MAX_NEWSLETTER_REQUEST_BYTES
  ) {
    throw new RangeError("Request body is too large.");
  }

  const parsed = JSON.parse(text) as unknown;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new SyntaxError("Request body must be a JSON object.");
  }
  return parsed as NewsletterRequestBody;
}

async function verifyTurnstile(
  request: Request,
  token: string,
): Promise<boolean> {
  const payload = new URLSearchParams({
    secret: env("TURNSTILE_SECRET"),
    response: token,
    idempotency_key: crypto.randomUUID(),
  });
  const remoteIp = clientIp(request);
  if (remoteIp) payload.set("remoteip", remoteIp);

  const response = await fetch(TURNSTILE_SITEVERIFY_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: payload,
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error("Turnstile verification service was unavailable.");
  }

  const result = await response.json() as TurnstileResult;
  if (result.success !== true) return false;

  const expectedAction = Deno.env.get("NEWSLETTER_TURNSTILE_EXPECTED_ACTION")
    ?.trim() || NEWSLETTER_TURNSTILE_ACTION;
  if (result.action !== expectedAction) return false;

  const expectedHostnames = commaSeparatedEnv(
    "TURNSTILE_EXPECTED_HOSTNAMES",
    DEFAULT_EXPECTED_HOSTNAMES,
  );
  return Boolean(result.hostname && expectedHostnames.has(result.hostname));
}

Deno.serve(async (request) => {
  const requestOrigin = request.headers.get("origin");
  const allowedOrigins = commaSeparatedEnv(
    "NEWSLETTER_ALLOWED_ORIGINS",
    DEFAULT_ALLOWED_ORIGINS,
  );
  const allowedOrigin = requestOrigin && allowedOrigins.has(requestOrigin)
    ? requestOrigin
    : null;

  if (!requestOrigin || !allowedOrigin) {
    return jsonResponse(null, {
      ok: false,
      code: "origin_not_allowed",
      message: "Origin is not allowed.",
    }, 403);
  }
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: corsHeaders(allowedOrigin),
    });
  }
  if (request.method !== "POST") {
    return jsonResponse(allowedOrigin, {
      ok: false,
      code: "method_not_allowed",
      message: "Method not allowed.",
    }, 405);
  }

  let body: NewsletterRequestBody;
  try {
    body = await parseRequest(request);
  } catch (error) {
    return jsonResponse(allowedOrigin, {
      ok: false,
      code: "invalid_request",
      message: error instanceof RangeError
        ? "The request is too large."
        : "Send a valid newsletter request.",
    }, error instanceof RangeError ? 413 : 400);
  }

  const validation = validateNewsletterRequest(body);
  if (!validation.ok) {
    const message = validation.code === "invalid_email"
      ? "Enter a valid email address."
      : validation.code === "consent_required"
      ? "Consent is required to subscribe."
      : validation.code === "invalid_source"
      ? "Invalid signup source."
      : validation.code === "turnstile_invalid"
      ? "Complete the security check and try again."
      : "Check the signup information and try again.";
    return jsonResponse(allowedOrigin, {
      ok: false,
      code: validation.code,
      message,
    }, 400);
  }
  if (validation.spam) {
    return jsonResponse(allowedOrigin, { ok: true, message: SUCCESS_MESSAGE });
  }

  const signup = validation.value;

  try {
    const turnstileValid = await verifyTurnstile(
      request,
      signup.turnstileToken,
    );
    if (!turnstileValid) {
      return jsonResponse(allowedOrigin, {
        ok: false,
        code: "turnstile_invalid",
        message: "The security check expired. Please try again.",
      }, 403);
    }

    const attributes: Record<string, string> = {};
    if (signup.name) attributes.FIRSTNAME = signup.name;
    if (signup.county) attributes.SJ_COUNTY = signup.county;
    if (signup.interest) attributes.SJ_INTEREST = signup.interest;

    const result = await requestNewsletterConfirmation(
      createAdminClient(),
      signup.email,
      signup.source,
      attributes,
    );
    if (result !== "provider_error") {
      return jsonResponse(allowedOrigin, { ok: true, message: SUCCESS_MESSAGE });
    }

    return jsonResponse(allowedOrigin, {
      ok: false,
      code: "provider_unavailable",
      message:
        "We could not start the confirmation email. Please try again shortly.",
    }, 502);
  } catch (error) {
    const configurationFailure = error instanceof ConfigurationError;
    console.error("Newsletter signup failed", {
      type: configurationFailure ? "configuration" : "service",
      message: error instanceof Error ? error.message : "Unknown error",
    });
    return jsonResponse(allowedOrigin, {
      ok: false,
      code: configurationFailure
        ? "configuration_error"
        : "service_unavailable",
      message:
        "Newsletter signup is temporarily unavailable. Please try again shortly.",
    }, configurationFailure ? 503 : 502);
  }
});
