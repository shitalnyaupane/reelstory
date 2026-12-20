import { z } from "zod";
import { parseLetterboxdInput } from "./letterboxd";

export const ArtworkOverrideSchema = z.object({
  posterPath: z.string().optional(),
  backdropPath: z.string().optional(),
  backdropNone: z.boolean().optional(),
});

export type ArtworkOverride = z.infer<typeof ArtworkOverrideSchema>;

export const MovieSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  originalTitle: z.string().optional(),
  releaseDate: z.string().optional(),
  releaseYear: z.number().int().min(1880).max(2100).optional(),
  tmdbId: z.number().int().optional(),
  posterPath: z.string().nullable().optional(),
  backdropPath: z.string().nullable().optional(),
  overview: z.string().optional(),
  letterboxdSlug: z.string().optional(),
  letterboxdUri: z.string().url().optional(),
  posterUrl: z.string().url().or(z.string().min(1)).or(z.literal("")),
  backdropUrl: z.string().url().optional(),
  director: z.string().optional(),
  runtimeMinutes: z.number().int().positive().optional(),
  genres: z.array(z.string()).default([]),
  artworkOverride: ArtworkOverrideSchema.optional(),
});

export type Movie = z.infer<typeof MovieSchema>;

export const TmdbImageSchema = z.object({
  filePath: z.string().min(1),
  width: z.number().int().nonnegative(),
  height: z.number().int().nonnegative(),
  language: z.string().nullable(),
  voteAverage: z.number(),
  voteCount: z.number().int().nonnegative(),
});

export type TmdbImage = z.infer<typeof TmdbImageSchema>;

export const TmdbImagesResponseSchema = z.object({
  posters: z.array(TmdbImageSchema),
  backdrops: z.array(TmdbImageSchema),
});

export type TmdbImagesResponse = z.infer<typeof TmdbImagesResponseSchema>;

export const TmdbImagesRequestSchema = z.object({
  tmdbId: z.number().int().positive(),
  allLanguages: z.boolean().default(false),
});

export type TmdbImagesRequest = z.infer<typeof TmdbImagesRequestSchema>;

export const TmdbMovieSchema = z.object({
  tmdbId: z.number().int().positive(),
  title: z.string().min(1),
  originalTitle: z.string().min(1),
  releaseDate: z.string().nullable(),
  releaseYear: z.number().int().min(1880).max(2100).nullable(),
  overview: z.string(),
  posterPath: z.string().nullable(),
  backdropPath: z.string().nullable(),
  director: z.string().nullable().optional(),
  runtimeMinutes: z.number().int().positive().nullable().optional(),
  genres: z.array(z.string()),
  originalLanguage: z.string().nullable().optional(),
});

export type TmdbMovie = z.infer<typeof TmdbMovieSchema>;

export const TmdbSearchRequestSchema = z.object({
  query: z.string().trim().min(1).max(100),
  page: z.coerce.number().int().min(1).max(100).default(1),
  year: z.coerce.number().int().min(1880).max(2100).optional(),
});

export type TmdbSearchRequest = z.infer<typeof TmdbSearchRequestSchema>;

export const TmdbSearchResponseSchema = z.object({
  page: z.number().int().positive(),
  totalPages: z.number().int().nonnegative(),
  totalResults: z.number().int().nonnegative(),
  results: z.array(TmdbMovieSchema),
});

export type TmdbSearchResponse = z.infer<typeof TmdbSearchResponseSchema>;

export const ActivityTypeSchema = z.enum([
  "watch",
  "like",
  "review",
  "rating",
  "top_four",
]);

export type ActivityType = z.infer<typeof ActivityTypeSchema>;

export const ActivitySourceSchema = z.enum([
  "letterboxd_csv",
  "letterboxd_rss",
  "letterboxd_api",
  "manual",
  "tmdb",
]);

export type ActivitySource = z.infer<typeof ActivitySourceSchema>;

export const ReviewAlignSchema = z.enum(["left", "center", "right", "justify"]);

export type ReviewAlign = z.infer<typeof ReviewAlignSchema>;

export const ReviewFontSchema = z.enum([
  "display",
  "body",
  "mono",
  "general-sans",
  "satoshi",
  "switzer",
  "inter",
  "manrope",
  "plus-jakarta-sans",
  "dm-sans",
  "onest",
  "instrument-sans",
  "albert-sans",
  "clash-display",
  "cabinet-grotesk",
  "bricolage-grotesque",
  "unbounded",
  "syne",
  "space-grotesk",
  "sentient",
  "gambetta",
  "instrument-serif",
  "gloock",
]);

export type ReviewFont = z.infer<typeof ReviewFontSchema>;

export const ReviewSpanSchema = z.object({
  start: z.number().int().nonnegative(),
  end: z.number().int().nonnegative(),
  color: z.string().optional(),
  highlight: z.string().optional(),
  underline: z.boolean().optional(),
});

export type ReviewSpan = z.infer<typeof ReviewSpanSchema>;

export const ReviewStyleSchema = z.object({
  align: ReviewAlignSchema.optional(),
  font: ReviewFontSchema.optional(),
  color: z.string().optional(),
  highlight: z.string().optional(),
  underline: z.boolean().optional(),
  spans: z.array(ReviewSpanSchema).optional(),
});

export type ReviewStyle = z.infer<typeof ReviewStyleSchema>;

export const FilmActivitySchema = z.object({
  id: z.string().min(1),
  movieId: z.string().min(1),
  type: ActivityTypeSchema,
  watchedDate: z.string().optional(),
  loggedDate: z.string(),
  rating: z.number().min(0.5).max(5.0).optional(),
  reviewText: z.string().optional(),
  isRewatch: z.boolean().default(false),
  like: z.boolean().default(false),
  tags: z.array(z.string()).default([]),
  source: ActivitySourceSchema,
  letterboxdUsername: z.string().optional(),
  letterboxdAvatarUrl: z.string().optional(),
  reviewStyle: ReviewStyleSchema.optional(),
  studioReview: z.boolean().optional(),
});

export type FilmActivity = z.infer<typeof FilmActivitySchema>;

export const ImportedProfileSchema = z.object({
  id: z.string().min(1),
  username: z.string().min(1),
  displayName: z.string().optional(),
  letterboxdUrl: z.string().url(),
  avatarUrl: z.string().url().optional(),
  streakCount: z.number().int().nonnegative().default(0),
  yearFilmCount: z.number().int().nonnegative().default(0),
  totalLogged: z.number().int().nonnegative().default(0),
  lastSyncedAt: z.string().optional(),
});

export type ImportedProfile = z.infer<typeof ImportedProfileSchema>;

export const ProfileInputSchema = z
  .string()
  .trim()
  .min(1, "Username or Letterboxd URL required")
  .transform((val, ctx) => {
    const parsed = parseLetterboxdInput(val);

    if (parsed.kind === "film") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Film links are imported as films, not as a profile feed.",
      });
      return z.NEVER;
    }

    if (parsed.kind === "unsupported") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Paste a Letterboxd profile, review, or film URL.",
      });
      return z.NEVER;
    }

    const username =
      parsed.kind === "profile" || parsed.kind === "review"
        ? parsed.username!.toLowerCase()
        : val.replace(/^@/, "").toLowerCase();

    return {
      username,
      profileUrl: `https://letterboxd.com/${username}/`,
      rssUrl: `https://letterboxd.com/${username}/rss/`,
    };
  });

export const LetterboxdDiaryRowSchema = z.object({
  Date: z.string().optional(),
  Name: z.string().min(1),
  Year: z.string().transform((v) => parseInt(v, 10) || 0),
  "Letterboxd URI": z.string().optional(),
  Rating: z
    .string()
    .optional()
    .transform((v) => (v ? parseFloat(v) : undefined)),
  Rewatch: z
    .string()
    .optional()
    .transform((v) => v?.toLowerCase() === "yes"),
  Tags: z.string().optional(),
  "Watched Date": z.string().optional(),
});

export const LetterboxdRatingsRowSchema = z.object({
  Date: z.string().optional(),
  Name: z.string().min(1),
  Year: z.string().transform((v) => parseInt(v, 10) || 0),
  "Letterboxd URI": z.string().optional(),
  Rating: z.string().transform((v) => parseFloat(v) || 0),
});

export const LetterboxdWatchedRowSchema = z.object({
  Date: z.string().optional(),
  Name: z.string().min(1),
  Year: z.string().transform((v) => parseInt(v, 10) || 0),
  "Letterboxd URI": z.string().optional(),
});

export const LetterboxdReviewsRowSchema = z.object({
  Date: z.string().optional(),
  Name: z.string().min(1),
  Year: z.string().transform((v) => parseInt(v, 10) || 0),
  "Letterboxd URI": z.string().optional(),
  Rating: z
    .string()
    .optional()
    .transform((v) => (v ? parseFloat(v) : undefined)),
  Rewatch: z
    .string()
    .optional()
    .transform((v) => v?.toLowerCase() === "yes"),
  Review: z.string().optional(),
  Tags: z.string().optional(),
  "Watched Date": z.string().optional(),
});

export const ElementRectSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number().positive(),
  height: z.number().positive(),
  rotation: z.number().default(0),
  zIndex: z.number().int().default(0),
});

export type ElementRect = z.infer<typeof ElementRectSchema>;

export const ElementStyleSchema = z.object({
  fill: z.string().optional(),
  stroke: z.string().optional(),
  strokeWidth: z.number().optional(),
  opacity: z.number().min(0).max(1).optional(),
  fontFamily: z.string().optional(),
  fontSize: z.number().positive().optional(),
  fontWeight: z.string().optional(),
  fontStyle: z.enum(["normal", "italic"]).optional(),
  textAlign: z.enum(["left", "center", "right", "justify"]).optional(),
  textDecoration: z.enum(["underline"]).optional(),
  highlightColor: z.string().optional(),
  spans: z.array(ReviewSpanSchema).optional(),
  letterSpacing: z.string().optional(),
  lineHeight: z.number().optional(),
  borderRadius: z.number().nonnegative().optional(),
  shadowColor: z.string().optional(),
  shadowBlur: z.number().optional(),
  shadowOffsetY: z.number().optional(),
  fit: z.enum(["cover", "contain"]).optional(),
});

export type ElementStyle = z.infer<typeof ElementStyleSchema>;

export const StoryElementTypeSchema = z.enum([
  "poster",
  "backdrop",
  "avatar",
  "text",
  "rating_stars",
  "date_badge",
  "grain",
  "shape",
  "footer_mark",
]);

export type StoryElementType = z.infer<typeof StoryElementTypeSchema>;

export const StoryElementSchema = z.object({
  id: z.string().min(1),
  type: StoryElementTypeSchema,
  rect: ElementRectSchema,
  style: ElementStyleSchema,
  content: z.string().optional(),
  ratingValue: z.number().min(0.5).max(5.0).optional(),
  metadata: z.record(z.any()).optional(),
});

export type StoryElement = z.infer<typeof StoryElementSchema>;

export const StoryCanvasSchema = z.object({
  width: z.number().int().positive().default(1080),
  height: z.number().int().positive().default(1920),
  aspectRatio: z.enum(["9:16", "1:1", "1080:566"]).default("9:16"),
  backgroundColor: z.string().default("#0A0A0C"),
  backgroundGradient: z.string().optional(),
  backgroundImageUrl: z.string().optional(),
  safeZones: z
    .object({
      top: z.number().default(250),
      bottom: z.number().default(250),
      left: z.number().default(65),
      right: z.number().default(65),
    })
    .default({ top: 250, bottom: 250, left: 65, right: 65 }),
});

export type StoryCanvas = z.infer<typeof StoryCanvasSchema>;

export const StoryDocumentSchema = z.object({
  version: z.literal("1.0.0"),
  id: z.string().min(1),
  templateId: z.string().min(1),
  layoutId: z.string().min(1).optional(),
  title: z.string().min(1),
  canvas: StoryCanvasSchema,
  elements: z.array(StoryElementSchema),
  metadata: z.object({
    movieId: z.string().optional(),
    activityId: z.string().optional(),
    primaryArtwork: z.enum(["poster", "backdrop"]).optional(),
    createdAt: z.string(),
    updatedAt: z.string(),
  }),
});

export type StoryDocument = z.infer<typeof StoryDocumentSchema>;
