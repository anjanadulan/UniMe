import { getRequestIdentity } from "@/lib/auth/admin";

export async function GET() {
  const identity = await getRequestIdentity();
  const headers = { "Cache-Control": "private, no-store" };
  if (identity?.profile?.accountStatus !== "active") {
    return Response.json(null, { status: 404, headers });
  }
  const { role, handle, displayName, avatarUrl, avatarSeed } = identity.profile;
  return Response.json({ role, handle, displayName, avatarUrl, avatarSeed }, { headers });
}
