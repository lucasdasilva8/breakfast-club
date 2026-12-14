/** Helpers for chapter-locked spoiler shields. */

export function readerChapterIndex(
  chapters: { id: string; index: number }[],
  currentChapterId: string | null | undefined
): number | null {
  if (!currentChapterId) return null;
  const match = chapters.find((c) => c.id === currentChapterId);
  return match ? match.index : null;
}

/** True when the viewed chapter is ahead of the reader's logged progress. */
export function isChapterLocked(
  chapterIndex: number,
  readerIndex: number | null,
  opts: { finished?: boolean; signedIn?: boolean } = {}
): boolean {
  if (!opts.signedIn) return false;
  if (opts.finished) return false;
  if (readerIndex == null) return false;
  return chapterIndex > readerIndex;
}
