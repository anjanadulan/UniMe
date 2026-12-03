"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth, isAuthConfigured } from "@/lib/auth/auth";

export async function signOutAction() {
  if (isAuthConfigured()) {
    await getAuth().api.signOut({
      headers: await headers(),
    });
  }
  redirect("/");
}
