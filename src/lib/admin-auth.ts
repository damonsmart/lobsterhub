import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "lobsterhub_admin_2024";
const ADMIN_JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "lobsterhub_dev_secret_change_in_prod_2024"
);
const ADMIN_JWT_EXPIRY = "24h";

export interface AdminJWTPayload {
  role: "admin";
}

export function verifyAdminPassword(password: string): boolean {
  return password === ADMIN_PASSWORD;
}

export async function signAdminToken(): Promise<string> {
  return new SignJWT({ role: "admin" } as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(ADMIN_JWT_EXPIRY)
    .sign(ADMIN_JWT_SECRET);
}

export async function verifyAdminToken(token: string): Promise<AdminJWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, ADMIN_JWT_SECRET);
    if (payload.role !== "admin") return null;
    return { role: "admin" };
  } catch {
    return null;
  }
}

export async function requireAdmin(): Promise<AdminJWTPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return null;
  return verifyAdminToken(token);
}
