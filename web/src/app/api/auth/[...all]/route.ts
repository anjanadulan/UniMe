import { toNextJsHandler } from "better-auth/next-js";
import { NextResponse, type NextRequest } from "next/server";
import { getAuth, isAuthConfigured } from "@/lib/auth/auth";

export async function GET(request: NextRequest) {
  if (!isAuthConfigured()) {
    return NextResponse.json(
      { error: "Authentication is not configured yet." },
      { status: 503 }
    );
  }
  const handler = toNextJsHandler(getAuth());
  return handler.GET(request);
}

export async function POST(request: NextRequest) {
  if (!isAuthConfigured()) {
    return NextResponse.json(
      { error: "Authentication is not configured yet." },
      { status: 503 }
    );
  }
  const handler = toNextJsHandler(getAuth());
  return handler.POST(request);
}
