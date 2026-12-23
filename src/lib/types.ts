export type BookLogStatus = "WANT_TO_READ" | "READING" | "FINISHED" | "DNF";

export const BOOK_LOG_STATUSES: { value: BookLogStatus; label: string }[] = [
  { value: "WANT_TO_READ", label: "Want to read" },
  { value: "READING", label: "Currently reading" },
  { value: "FINISHED", label: "Finished" },
  { value: "DNF", label: "Did not finish" },
];

export type OpenLibraryDoc = {
  key: string;
  title: string;
  author_name?: string[];
  cover_i?: number;
  subject?: string[];
  number_of_pages_median?: number;
  first_publish_year?: number;
};
