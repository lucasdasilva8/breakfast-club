/** Seeded demo accounts used for starter margin notes. */

export function isExampleNoteEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.toLowerCase().endsWith("@breakfast.club") && email.toLowerCase().startsWith("seed.");
}

export function hasExampleNotes(
  comments: { user?: { email?: string | null } | null }[]
): boolean {
  return comments.some((c) => isExampleNoteEmail(c.user?.email));
}
