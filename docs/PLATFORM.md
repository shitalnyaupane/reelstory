# Platform contract

Server routes, storage formats and deployment rules shared by the web app and the packages.

## API v1

All metadata routes live under `/api/v1` and run only on the server.

| Route                                 | Method | Input                                   | Cache-Control                                   |
| ------------------------------------- | ------ | --------------------------------------- | ----------------------------------------------- |
| `/api/v1/tmdb/search`                 | GET    | `query`, `page` (1-100), `year`         | `s-maxage=300, stale-while-revalidate=3600`     |
| `/api/v1/tmdb/trending`               | GET    | `page` (1-100), `window` (`day`/`week`) | `s-maxage=21600, stale-while-revalidate=86400`  |
| `/api/v1/tmdb/movies/[tmdbId]`        | GET    | numeric TMDB id                         | `s-maxage=86400, stale-while-revalidate=604800` |
| `/api/v1/tmdb/movies/[tmdbId]/images` | GET    | numeric id, `allLanguages`              | `s-maxage=86400, stale-while-revalidate=604800` |
| `/api/v1/letterboxd/rss`              | GET    | `username`                              | `s-maxage=300, stale-while-revalidate=3600`     |
| `/api/v1/letterboxd/avatar`           | GET    | `url` (allow-listed https hosts)        | `s-maxage=86400, stale-while-revalidate=604800` |
| `/api/v1/letterboxd/resolve`          | GET    | `url`                                   | depends on result                               |

Success responses are JSON with `X-Content-Type-Options: nosniff` and the cache policy above, or `Cache-Control: no-store` when no policy applies.

Errors use one envelope:

```json
{
  "error": { "code": "invalid_search", "message": "Search query is required." }
}
```

`retryAfterSeconds` is added for `429` responses, which also send `Retry-After`. The full code list is `API_ERROR_CODES` in `packages/validation/src/api.ts`. Error responses are always `no-store`.

## Rate limiter

`guardRateLimit` runs on every `/api/v1` route. It uses a fixed-window counter per key, held in process memory (`apps/web/src/lib/rate-limit.ts`). It resets on restart and is per instance; it is not a global quota across containers or serverless instances.

| Variable                    | Default | Meaning                             |
| --------------------------- | ------- | ----------------------------------- |
| `RATE_LIMIT_MAX`            | `120`   | Requests per key per window         |
| `RATE_LIMIT_WINDOW_MS`      | `60000` | Window length                       |
| `RATE_LIMIT_MAX_ENTRIES`    | `10000` | Eviction cap for tracked keys       |
| `RATE_LIMIT_TRUSTED_HEADER` | unset   | Header carrying the client identity |

When `RATE_LIMIT_TRUSTED_HEADER` is set, the key is the first comma-separated value of that header. Set it only when a trusted reverse proxy overwrites the header on every request; otherwise a client can spoof it and bypass the limit. Unset, every direct request shares the key `direct`.

## Backup format

Backups are a local JSON file, never uploaded.

```json
{
  "format": "reelstory-backup",
  "version": 1,
  "exportedAt": "2026-12-21T12:00:00.000Z",
  "appVersion": "0.1.0",
  "data": {
    "movies": [],
    "activities": [],
    "profile": null,
    "letterboxdFilms": [],
    "importMeta": null,
    "syncState": null,
    "settings": null,
    "projects": []
  }
}
```

`createBackup` and `parseBackup` live in `packages/storage/src/backup.ts`; the schema is `BackupBundleSchema` in `packages/validation/src/backup.ts`. Import validates the whole bundle before writing and fails with `invalid_json`, `invalid_format` or `unsupported_version`.

## Share target

The manifest declares `share_target` with `action: "/share"`, `method: "GET"` and the `url` and `text` parameters. `GET /share` takes the shared URL, or the first URL embedded in the shared text, classifies it with `classifyLetterboxdUrl` and redirects:

- Profile, review, diary entry or film: `/?share=<url>`
- Short link, untrusted host, invalid input or empty payload: `/?shareNotice=<short-link|hostile|invalid|empty>`

The app only parses the URL. It never fetches Letterboxd HTML for the shared page.

## Docker and image cache

The web image is multi-stage. The TMDB token is passed to the build as the BuildKit secret `tmdb_token` for static generation and is not stored in image layers. The running server still needs `TMDB_ACCESS_TOKEN` in its environment for the API routes.

`/app/apps/web/.next/cache/images` is declared as a volume and holds Next.js optimized images. Mount a named volume there so optimized hero posters survive container restarts. `next.config.ts` sets `images.minimumCacheTTL` to 7 days. The final image runs the standalone server with `node apps/web/server.js`; `next start` is not supported with `output: "standalone"`.

## Package platform rule

Packages that must run outside the browser (`validation`, `renderer`, `templates`, `movie-providers`, `ui-tokens`, `profile-import`) must not compile against the DOM lib. Their `tsconfig.json` omits `dom` and `dom.iterable`, and `packages/validation/test/platform-neutral.test.ts` enforces it. Browser-only code stays in `apps/web`.
