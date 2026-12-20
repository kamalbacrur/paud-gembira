import crypto from "node:crypto";
import {
  ADMIN_SESSION_DURATION_MS,
  isRoleSubjectToSessionTimeout,
  type UserRole,
} from "@/lib/auth/sessionProfile";

export const ADMIN_SESSION_COOKIE_NAME = "pg_admin_session_exp";

interface SignedSessionPayload {
  role: "operator" | "kepala_paud";
  exp: number;
}

function getSigningSecret(): Buffer {
  const explicit = (process.env.SESSION_COOKIE_SECRET ?? "").trim();
  if (explicit) {
    return crypto.createHash("sha256").update(explicit).digest();
  }
  const fallbackSeed =
    (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim() ||
    (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim() ||
    "paud-gembira-local-dev";
  return crypto
    .createHash("sha256")
    .update(`${fallbackSeed}::pg_admin_session_hmac_v1`)
    .digest();
}

function signData(encodedPayload: string): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(encodedPayload)
    .digest("hex");
}

export function createSignedAdminSessionToken(
  role: UserRole,
  nowMs = Date.now()
): { token: string; expiresAt: number } | null {
  if (!isRoleSubjectToSessionTimeout(role)) return null;
  const expiresAt = nowMs + ADMIN_SESSION_DURATION_MS;
  const payload: SignedSessionPayload = {
    role: role as "operator" | "kepala_paud",
    exp: expiresAt,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = signData(encoded);
  return { token: `${encoded}.${sig}`, expiresAt };
}

export function verifySignedAdminSessionToken(
  token: string | undefined | null,
  nowMs = Date.now()
): {
  present: boolean;
  validSignature: boolean;
  expired: boolean;
  role?: "operator" | "kepala_paud";
  expiresAt?: number;
} {
  if (!token || !token.includes(".")) {
    return { present: false, validSignature: false, expired: false };
  }

  const [encoded, providedSig] = token.split(".");
  if (!encoded || !providedSig) {
    return { present: true, validSignature: false, expired: true };
  }

  const expectedSig = signData(encoded);
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return { present: true, validSignature: false, expired: true };
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SignedSessionPayload;
    if (
      (parsed.role !== "operator" && parsed.role !== "kepala_paud") ||
      typeof parsed.exp !== "number" ||
      !Number.isFinite(parsed.exp)
    ) {
      return { present: true, validSignature: false, expired: true };
    }
    return {
      present: true,
      validSignature: true,
      expired: nowMs >= parsed.exp,
      role: parsed.role,
      expiresAt: parsed.exp,
    };
  } catch {
    return { present: true, validSignature: false, expired: true };
  }
}

export function getAdminSessionCookieOptions(expiresAt?: number) {
  const isProd = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isProd,
    path: "/",
    ...(expiresAt
      ? {
          maxAge: Math.max(1, Math.floor((expiresAt - Date.now()) / 1000)),
          expires: new Date(expiresAt),
        }
      : {
          maxAge: 0,
          expires: new Date(0),
        }),
  };
}
