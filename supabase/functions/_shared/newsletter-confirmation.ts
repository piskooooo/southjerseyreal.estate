import type { SupabaseClient } from "npm:@supabase/supabase-js@2.110.6";

const BREVO_DOI_ENDPOINT =
  "https://api.brevo.com/v3/contacts/doubleOptinConfirmation";

type BrevoError = {
  code?: string;
  message?: string;
};

export class NewsletterConfigurationError extends Error {}

export function newsletterEnv(name: string): string {
  const value = Deno.env.get(name)?.trim();
  if (!value) throw new NewsletterConfigurationError(`Missing ${name}.`);
  return value;
}

function positiveIntegerEnv(name: string): number {
  const value = Number(newsletterEnv(name));
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new NewsletterConfigurationError(`${name} must be a positive integer.`);
  }
  return value;
}

async function emailHash(email: string): Promise<string> {
  const auditKey = newsletterEnv("NEWSLETTER_AUDIT_HMAC_KEY");
  if (auditKey.length < 32) {
    throw new NewsletterConfigurationError(
      "NEWSLETTER_AUDIT_HMAC_KEY must be at least 32 characters.",
    );
  }
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(auditKey),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(email),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function requestBrevoDoubleOptIn(
  email: string,
  attributes: Record<string, string>,
): Promise<{ accepted: boolean; duplicate: boolean; code: string | null }> {
  const redirectUrl = newsletterEnv("BREVO_DOI_REDIRECT_URL");
  try {
    const parsedRedirect = new URL(redirectUrl);
    if (parsedRedirect.protocol !== "https:") throw new Error();
  } catch {
    throw new NewsletterConfigurationError(
      "BREVO_DOI_REDIRECT_URL must be a valid HTTPS URL.",
    );
  }

  const response = await fetch(BREVO_DOI_ENDPOINT, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "api-key": newsletterEnv("BREVO_API_KEY"),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email,
      includeListIds: [positiveIntegerEnv("BREVO_NEWSLETTER_LIST_ID")],
      redirectionUrl: redirectUrl,
      templateId: positiveIntegerEnv("BREVO_DOI_TEMPLATE_ID"),
      ...(Object.keys(attributes).length ? { attributes } : {}),
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (response.ok) return { accepted: true, duplicate: false, code: null };

  let error: BrevoError = {};
  try {
    error = await response.json() as BrevoError;
  } catch {
    // The bounded HTTP status is enough for the internal audit record.
  }
  const code = typeof error.code === "string"
    ? error.code.slice(0, 100)
    : `http_${response.status}`;
  const duplicate = code === "duplicate_parameter" ||
    code === "duplicate_request";
  return { accepted: false, duplicate, code };
}

async function updateAuditStatus(
  admin: SupabaseClient,
  hashedEmail: string,
  attemptId: string,
  providerStatus:
    | "confirmation_requested"
    | "already_registered"
    | "provider_error",
  providerCode: string | null,
): Promise<void> {
  const { data, error } = await admin.rpc(
    "complete_newsletter_signup_request",
    {
      p_email_hash: hashedEmail,
      p_attempt_id: attemptId,
      p_provider_status: providerStatus,
      p_provider_code: providerCode,
    },
  );
  if (error || data !== true) {
    throw new Error("The newsletter audit status could not be updated.");
  }
}

// Call only after an explicit opt-in and server-side form verification.
export async function requestNewsletterConfirmation(
  admin: SupabaseClient,
  email: string,
  source: "newsletter_page" | "contact_page",
  attributes: Record<string, string> = {},
): Promise<"confirmation_requested" | "already_requested" | "provider_error"> {
  const attemptId = crypto.randomUUID();
  const hashedEmail = await emailHash(email);
  const { data: shouldRequestConfirmation, error: auditError } = await admin
    .rpc(
      "begin_newsletter_signup_request",
      {
        p_email_hash: hashedEmail,
        p_source: source,
        p_attempt_id: attemptId,
      },
    );
  if (auditError) throw auditError;

  if (shouldRequestConfirmation !== true) return "already_requested";

  let brevo: Awaited<ReturnType<typeof requestBrevoDoubleOptIn>>;
  try {
    brevo = await requestBrevoDoubleOptIn(email, attributes);
  } catch (providerError) {
    try {
      await updateAuditStatus(
        admin,
        hashedEmail,
        attemptId,
        "provider_error",
        "request_failed",
      );
    } catch (auditUpdateError) {
      console.error("Newsletter failure status could not be saved", {
        attemptId,
        message: auditUpdateError instanceof Error
          ? auditUpdateError.message
          : "Unknown error",
      });
    }
    throw providerError;
  }

  const providerStatus = brevo.accepted
    ? "confirmation_requested"
    : brevo.duplicate
    ? "already_registered"
    : "provider_error";

  try {
    await updateAuditStatus(
      admin,
      hashedEmail,
      attemptId,
      providerStatus,
      brevo.code,
    );
  } catch (auditUpdateError) {
    console.error("Newsletter completion status could not be saved", {
      attemptId,
      message: auditUpdateError instanceof Error
        ? auditUpdateError.message
        : "Unknown error",
    });
  }

  if (brevo.accepted) return "confirmation_requested";
  if (brevo.duplicate) return "already_requested";

  console.error("Brevo DOI request failed", { attemptId, code: brevo.code });
  return "provider_error";
}
