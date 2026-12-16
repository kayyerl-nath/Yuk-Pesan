import crypto from "node:crypto";
import { cookies } from "next/headers";
import { queryOne } from "./db";
import type { UserPublic, UserRole } from "./types";

export const SESSION_COOKIE_NAME = "yukpesan_session";
const SESSION_MAX_AGE_SEC = 60 * 60 * 24; // 24 hours

interface SessionPayload {
  userId: number;
  role: UserRole;
  exp: number;
}

function getSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  const row = queryOne<{ session_secret: string }>(
    "SELECT session_secret FROM settings WHERE id = 1"
  );
  return row?.session_secret || "fallback-yukpesan-dev-secret-key";
}

export function createSessionToken(userId: number, role: UserRole): string {
  const payload: SessionPayload = {
    userId,
    role,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SEC,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!payload.userId || !payload.exp) return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function setSessionCookie(userId: number, role: UserRole) {
  const token = createSessionToken(userId, role);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SEC,
    secure: process.env.COOKIE_SECURE === "true",
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getCurrentUser(): Promise<UserPublic | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = verifySessionToken(token);
  if (!payload) return null;

  const user = queryOne<UserPublic>(
    "SELECT id, name, username, role, is_active, created_at FROM users WHERE id = ? AND is_active = 1",
    payload.userId
  );

  return user ?? null;
}

export async function requireStaffUser(requiredRole?: UserRole): Promise<
  | { user: UserPublic; error?: undefined }
  | { user?: undefined; error: { message: string; status: number } }
> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: { message: "Silakan login terlebih dahulu.", status: 401 } };
  }
  if (requiredRole && user.role !== requiredRole) {
    return {
      error: {
        message: "Akses ditolak. Fitur ini khusus untuk Owner / Bos.",
        status: 403,
      },
    };
  }
  return { user };
}
