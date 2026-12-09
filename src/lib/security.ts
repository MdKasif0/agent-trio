/**
 * Security rules shared by next.config.ts (response headers) and the API route (request checks).
 * Pure functions, unit-tested in security.test.ts.
 */

/**
 * Content-Security-Policy for a statically rendered app (no nonces: Next's own inline bootstrap
 * scripts and the pre-paint theme script need 'unsafe-inline'). Everything else is locked to this
 * origin: the AI is called server-side, so the browser never talks to a third party.
 */
export function contentSecurityPolicy(isDev: boolean): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
    "media-src 'none'",
    "object-src 'none'",
    "frame-src 'none'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export function securityHeaders(isDev: boolean): { key: string; value: string }[] {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(isDev) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    // The mic is used only by "Speak your event", on this origin; everything else is off.
    { key: "Permissions-Policy", value: "microphone=(self), camera=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
    { key: "X-DNS-Prefetch-Control", value: "off" },
  ];
}

/** Largest JSON body the agent route accepts before parsing it (bytes). */
export const MAX_BODY_BYTES = 64 * 1024;

/**
 * The caller's IP for rate limiting. Platform headers first (Netlify); otherwise the right-most
 * X-Forwarded-For entry, which the proxy (Cloud Run) appends, so a client can't spoof it.
 */
export function clientIp(headers: Headers): string {
  const platform = headers.get("x-nf-client-connection-ip")?.trim();
  if (platform) return platform;
  const forwarded = headers.get("x-forwarded-for")?.split(",").map((s) => s.trim()).filter(Boolean);
  return forwarded?.at(-1) || "local";
}

/**
 * Browsers always send Origin on a POST. If it's there, it must be this site: other websites
 * can't use the route as a free AI backend. Server-side tools (no Origin) are still allowed and
 * stay subject to the rate limit.
 */
export function isAllowedOrigin(headers: Headers): boolean {
  const origin = headers.get("origin");
  if (!origin) return true;
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  try {
    return !!host && new URL(origin).host === host.split(",")[0].trim();
  } catch {
    return false;
  }
}

/** True when the declared body size is over the limit (a missing or bad header is checked after reading). */
export function declaredTooLarge(headers: Headers, max = MAX_BODY_BYTES): boolean {
  const n = Number(headers.get("content-length"));
  return Number.isFinite(n) && n > max;
}
