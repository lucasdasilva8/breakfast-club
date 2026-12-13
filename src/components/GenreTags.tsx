type Props = {
  genres: string[];
  className?: string;
};

export function GenreTags({ genres, className = "" }: Props) {
  if (!genres.length) return null;
  return (
    <ul className={`genre-tags ${className}`.trim()} aria-label="Categories">
      {genres.map((genre) => (
        <li key={genre}>{genre}</li>
      ))}
    </ul>
  );
}
