import { timingSafeEqual } from "node:crypto";
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_TTL_SECONDS,
  createAdminSessionToken,
  isAdminSessionTokenValid,
} from "@/lib/admin-session";
import { NextRequest, NextResponse } from "next/server";

const noStoreHeaders = { "Cache-Control": "no-store" };

function safeEqual(value: string, expected: string) {
  const valueBuffer = Buffer.from(value);
  const expectedBuffer = Buffer.from(expected);

  return (
    valueBuffer.length === expectedBuffer.length &&
    timingSafeEqual(valueBuffer, expectedBuffer)
  );
}

function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
  };
}

export async function GET(request: NextRequest) {
  try {
    const isAuthenticated = isAdminSessionTokenValid(
      request.cookies.get(ADMIN_SESSION_COOKIE)?.value
    );

    return NextResponse.json(
      { authenticated: isAuthenticated },
      { status: isAuthenticated ? 200 : 401, headers: noStoreHeaders }
    );
  } catch (error) {
    console.error("Admin session validation failed:", error);
    return NextResponse.json(
      { error: "Admin authentication is not configured." },
      { status: 500, headers: noStoreHeaders }
    );
  }
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400, headers: noStoreHeaders }
    );
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { error: "Username and password are required." },
      { status: 400, headers: noStoreHeaders }
    );
  }

  const { username, password } = body as {
    username?: unknown;
    password?: unknown;
  };
  if (typeof username !== "string" || typeof password !== "string") {
    return NextResponse.json(
      { error: "Username and password are required." },
      { status: 400, headers: noStoreHeaders }
    );
  }

  const adminUsername = process.env.ADMIN_USERNAME;
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminUsername || !adminPassword) {
    console.error("Admin credentials not configured in environment variables");
    return NextResponse.json(
      { error: "Admin credentials are not configured." },
      { status: 500, headers: noStoreHeaders }
    );
  }

  const usernameMatches = safeEqual(username, adminUsername);
  const passwordMatches = safeEqual(password, adminPassword);
  if (!usernameMatches || !passwordMatches) {
    return NextResponse.json(
      { error: "Invalid credentials." },
      { status: 401, headers: noStoreHeaders }
    );
  }

  try {
    const response = NextResponse.json(
      { success: true },
      { status: 200, headers: noStoreHeaders }
    );
    response.cookies.set(ADMIN_SESSION_COOKIE, createAdminSessionToken(), {
      ...sessionCookieOptions(),
      maxAge: ADMIN_SESSION_TTL_SECONDS,
    });
    return response;
  } catch (error) {
    console.error("Admin session creation failed:", error);
    return NextResponse.json(
      { error: "Admin authentication is not configured." },
      { status: 500, headers: noStoreHeaders }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json(
    { success: true },
    { status: 200, headers: noStoreHeaders }
  );
  response.cookies.set(ADMIN_SESSION_COOKIE, "", {
    ...sessionCookieOptions(),
    maxAge: 0,
  });
  return response;
}
