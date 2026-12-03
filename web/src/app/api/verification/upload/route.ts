import { randomUUID } from "node:crypto";
import { put } from "@vercel/blob";
import { NextResponse, type NextRequest } from "next/server";
import { getAuth, isAuthConfigured } from "@/lib/auth/auth";

const MAX_ID_BYTES = 5 * 1024 * 1024;
const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(request: NextRequest) {
  if (!isAuthConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Authentication is not configured yet." },
      { status: 503 }
    );
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json(
      { ok: false, error: "Private Blob storage is not configured yet." },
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

  const ext = EXT_BY_MIME[file.type];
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
    const blob = await put(objectPath, file, {
      access: "private",
      addRandomSuffix: false,
      contentType: file.type,
    });

    return NextResponse.json({
      ok: true,
      objectPath: blob.pathname,
    });
  } catch (err) {
    console.error("Failed to upload student ID proof to Vercel Blob:", err);
    return NextResponse.json(
      { ok: false, error: "Upload failed. Please try again." },
      { status: 500 }
    );
  }
}
