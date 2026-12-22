# TMDB metadata gateway

ReelStory uses a server-side gateway for TMDB movie search, details, and image paths. Regular users do not need a TMDB account, API token, or settings. The gateway receives only movie search terms, pagination, an optional release year, or a TMDB movie ID. Letterboxd imports, activity, profile data, and story documents remain in browser storage and are not sent to TMDB.

## Local setup

1. Create a TMDB account and request an API Read Access Token from the API section of account settings. Review and accept TMDB's current API terms.
2. Copy `.env.example` to `apps/web/.env.local`.
3. Set `TMDB_ACCESS_TOKEN` in `apps/web/.env.local`, then restart the Next.js development server.

`.env.local` is ignored by Git. Never prefix the token with `NEXT_PUBLIC_`, put it in a URL, or share its value in logs, screenshots, issue reports, or client code. If the variable is missing, the gateway returns a clear server configuration error.

## Docker deployment

For the repository's Docker Compose setup, copy `.env.example` to `.env` at the repository root and set `TMDB_ACCESS_TOKEN` there before running `docker compose up --build`. Compose passes the variable to the Next.js server at runtime. `.env` is ignored by Git and excluded from the Docker build context.

The Docker build also needs the token as a BuildKit secret for static generation: `docker build --secret id=tmdb_token,src=<file> -t reelstory .`. The secret is not stored in image layers or history. For another Node deployment, set `TMDB_ACCESS_TOKEN` as a server-side runtime secret in the hosting provider. Do not bake it into the image or provide it to client-side build variables.

Mount a named volume at `/app/apps/web/.next/cache/images` so the Next.js image cache survives restarts. See [Platform contract](PLATFORM.md#docker-and-image-cache).

## Gateway behavior

- `GET /api/v1/tmdb/search` accepts a title query, page, and optional year.
- `GET /api/v1/tmdb/trending` returns the weekly or daily trending page used by the hero.
- `GET /api/v1/tmdb/movies/{tmdbId}` returns allowlisted movie details and director names only.
- `GET /api/v1/tmdb/movies/{tmdbId}/images` returns allowlisted poster and backdrop paths.
- Requests use the TMDB API Read Access Token in the server-side `Authorization: Bearer` header.
- TMDB search metadata is cached for 5 minutes and movie details for 24 hours using Next.js fetch revalidation.
- Concurrent identical requests may share an in-flight request within one Node process. This does not share state across serverless instances or containers.
- The client builds image URLs from validated TMDB paths and the fixed `https://image.tmdb.org/t/p` host. ReelStory does not proxy image bytes.
- Letterboxd data is never included in TMDB requests or cached by the gateway.

Search requests are debounced and validated. The gateway respects upstream `429` responses and `Retry-After`. Every `/api/v1` route also passes through a process-local fixed-window rate limiter (default 120 requests per minute per key); it resets on restart and does not coordinate multiple instances, so it is a per-instance guard, not a global quota. Set `RATE_LIMIT_TRUSTED_HEADER` only behind a proxy that overwrites that header. TMDB documents changing upper limits and asks clients to respect `429`; see [TMDB rate limiting](https://developer.themoviedb.org/docs/rate-limiting). Public gateway abuse remains a deployment risk without a shared rate-limit service.

## Attribution and licensing

The app's About & Credits section displays an approved TMDB logo and the required notice:

> This product uses the TMDB API but is not endorsed or certified by TMDB.

Use one of TMDB's [approved logos](https://www.themoviedb.org/about/logos-attribution) without changing its aspect ratio or colors. ReelStory currently assumes non-commercial testing and distribution. TMDB's [developer API terms](https://developer.themoviedb.org/docs/faq) require attribution for non-commercial use; commercial use requires separate licensing. Revisit licensing before introducing revenue or commercial distribution.

## Self-hosting

Self-hosters must obtain and configure their own TMDB API Read Access Token. The public ReelStory client never asks regular users to supply a token. Keep the token in the self-hosted server's environment or secret manager, and keep it out of the web bundle and source control.
