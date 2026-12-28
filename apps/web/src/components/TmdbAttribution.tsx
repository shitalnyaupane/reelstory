export function TmdbAttribution() {
  return (
    <footer
      aria-labelledby="tmdb-credits-heading"
      className="mx-auto w-full max-w-[1240px] border-t border-line/80 px-5 py-5 sm:px-8 md:px-10"
    >
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-3">
          <h2
            id="tmdb-credits-heading"
            className="text-xs font-medium text-text-soft"
          >
            About and credits
          </h2>
          <p className="text-xs text-muted">
            This product uses the TMDB API but is not endorsed or certified by TMDB.
          </p>
        </div>
        <a
          href="https://www.themoviedb.org"
          className="inline-flex min-h-11 w-fit shrink-0 items-center rounded-sm opacity-90 transition-opacity hover:opacity-100 focus-visible:outline-2 focus-visible:outline-accent-text"
          aria-label="The Movie Database (TMDB)"
        >
          <img src="/tmdb-logo.svg" alt="TMDB" width={100} height={13} />
        </a>
      </div>
    </footer>
  );
}
