import { auth } from "@/lib/auth";

/** Browse-first helper: never throw if auth/db is unavailable. */
export async function getSessionSafe() {
  try {
    return await auth();
  } catch {
    return null;
  }
}
