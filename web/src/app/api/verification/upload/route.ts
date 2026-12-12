import { randomUUID } from "node:crypto";
import { isProofStorageConfigured } from "@/lib/storage/proofs";
import { MAX_ID_BYTES, proofExtension } from "@/lib/verification/proof-file";
import { storeProofUpload, tryCleanupProofUploads } from "@/lib/verification/uploads";
import { NextResponse, type NextRequest } from "next/server";
import { getAuth, isAuthConfigured } from "@/lib/auth/auth";

export async function POST(request: NextRequest) {
  if (!isAuthConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Authentication is not configured yet." },
      { status: 503 }
    );
  }

  if (!isProofStorageConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Private R2 storage is not configured yet." },
      { status: 503 }
    );
  }

  const session = await getAuth().api.getSession({
    headers: request.headers,
  });

  if (!session?.user) {
    return NextResponse.json(
      { ok: false, error: "Sign in required." },
      { status: 401 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid multipart upload." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { ok: false, error: "Attach a student ID image file." },
      { status: 400 }
    );
  }

  const ext = await proofExtension(file);
  if (!ext) {
    return NextResponse.json(
      { ok: false, error: "Use a JPEG, PNG, or WebP image." },
      { status: 400 }
    );
  }

  if (file.size <= 0 || file.size > MAX_ID_BYTES) {
    return NextResponse.json(
      { ok: false, error: "Image must be 5 MB or smaller." },
      { status: 400 }
    );
  }

  const objectPath = `student-id-proofs/${session.user.id}/${randomUUID()}.${ext}`;

  try {
    const stored = await storeProofUpload(session.user.id, objectPath, file);
    // Also make progress while the scheduler is offline, without scanning R2.
    await tryCleanupProofUploads();
    if (!stored) {
      return NextResponse.json(
        { ok: false, error: "Upload no longer available. Reload and check your verification status." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      ok: true,
      objectPath,
    });
  } catch {
    console.error("Failed to store private student ID upload.");
    return NextResponse.json(
      { ok: false, error: "Upload failed. Please try again." },
      { status: 500 }
    );
  }
}
