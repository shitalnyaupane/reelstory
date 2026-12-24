export function TmdbAttribution() {
  return (
    <footer
      aria-labelledby="tmdb-credits-heading"
      className="mx-auto w-full max-w-[1240px] border-t border-line px-5 py-8 sm:px-8 md:px-10"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2
          id="tmdb-credits-heading"
          className="font-display text-lg text-text"
        >
          About and credits
        </h2>
        <a
          href="https://www.themoviedb.org"
          className="inline-flex min-h-11 w-fit items-center rounded-sm focus-visible:outline-2 focus-visible:outline-accent-text"
          aria-label="The Movie Database (TMDB)"
        >
          <img src="/tmdb-logo.svg" alt="TMDB" width={100} height={13} />
        </a>
      </div>
      <p className="mt-2 text-xs text-muted">
        This product uses the TMDB API but is not endorsed or certified by TMDB.
      </p>
    </footer>
  );
}
