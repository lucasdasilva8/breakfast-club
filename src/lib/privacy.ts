import type { FriendStatus } from "@/lib/friends";

/**
 * The one rule for who sees a reader’s shelves, stats, current read, notes and
 * friend list. Name, caption and chosen favorites are always visible so people
 * can find and add each other.
 */
export function canSeeReading(
  profileVisibility: string,
  status: FriendStatus
): boolean {
  return (
    status === "self" || status === "friends" || profileVisibility !== "friends"
  );
}
