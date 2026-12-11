import { getRequestIdentity } from "@/lib/auth/admin";
import {
  getMissingRequiredProfileFields,
  isRequiredProfileComplete,
} from "@/lib/validators/profile";

export async function GET() {
  const identity = await getRequestIdentity();
  const headers = { "Cache-Control": "private, no-store" };
  if (identity?.profile?.accountStatus !== "active") {
    return Response.json(null, { status: 404, headers });
  }
  const {
    role,
    handle,
    displayName,
    avatarUrl,
    avatarSeed,
    verificationStatus,
    universityId,
    customUniversityName,
    degreeProgram,
    onboardingCompletedAt,
  } = identity.profile;
  const missingFields = getMissingRequiredProfileFields(identity.profile);
  const profileIncomplete =
    !onboardingCompletedAt || !isRequiredProfileComplete(identity.profile);

  return Response.json(
    {
      role,
      handle,
      displayName,
      avatarUrl,
      avatarSeed,
      verificationStatus,
      universityId,
      customUniversityName,
      degreeProgram,
      profileIncomplete,
      missingFields,
    },
    { headers }
  );
}
