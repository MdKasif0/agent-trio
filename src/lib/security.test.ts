import { describe, expect, it } from "vitest";
import { clientIp, contentSecurityPolicy, declaredTooLarge, isAllowedOrigin, MAX_BODY_BYTES, securityHeaders } from "./security";

const h = (init: Record<string, string>) => new Headers(init);

describe("content security policy", () => {
  it("locks production to this origin", () => {
    const csp = contentSecurityPolicy(false);
    for (const d of ["default-src 'self'", "connect-src 'self'", "object-src 'none'", "frame-ancestors 'none'", "base-uri 'self'", "upgrade-insecure-requests"]) {
      expect(csp).toContain(d);
    }
    expect(csp).not.toContain("unsafe-eval");
  });
  it("only allows eval and websockets in development", () => {
    expect(contentSecurityPolicy(true)).toContain("'unsafe-eval'");
    expect(contentSecurityPolicy(true)).toContain("ws:");
  });
  it("sends the standard hardening headers and allows only the microphone", () => {
    const map = Object.fromEntries(securityHeaders(false).map((x) => [x.key, x.value]));
    expect(map["X-Content-Type-Options"]).toBe("nosniff");
    expect(map["X-Frame-Options"]).toBe("DENY");
    expect(map["Strict-Transport-Security"]).toMatch(/max-age=\d+/);
    expect(map["Permissions-Policy"]).toContain("microphone=(self)");
    expect(map["Permissions-Policy"]).toContain("camera=()");
  });
});

describe("request checks", () => {
  it("takes the proxy-appended IP, not a spoofed first entry", () => {
    expect(clientIp(h({ "x-forwarded-for": "6.6.6.6, 203.0.113.9" }))).toBe("203.0.113.9");
    expect(clientIp(h({ "x-nf-client-connection-ip": "198.51.100.1", "x-forwarded-for": "1.1.1.1" }))).toBe("198.51.100.1");
    expect(clientIp(h({}))).toBe("local");
  });
  it("allows same-origin and server-side calls, blocks other sites", () => {
    expect(isAllowedOrigin(h({ host: "agent-trio.run.app", origin: "https://agent-trio.run.app" }))).toBe(true);
    expect(isAllowedOrigin(h({ host: "agent-trio.run.app" }))).toBe(true);
    expect(isAllowedOrigin(h({ host: "agent-trio.run.app", origin: "https://evil.example" }))).toBe(false);
    expect(isAllowedOrigin(h({ host: "agent-trio.run.app", origin: "null" }))).toBe(false);
  });
  it("rejects declared bodies over the limit", () => {
    expect(declaredTooLarge(h({ "content-length": String(MAX_BODY_BYTES + 1) }))).toBe(true);
    expect(declaredTooLarge(h({ "content-length": "120" }))).toBe(false);
    expect(declaredTooLarge(h({}))).toBe(false);
  });
});
