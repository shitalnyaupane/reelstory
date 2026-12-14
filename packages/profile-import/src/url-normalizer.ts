import { ProfileInputSchema } from '@reelstory/validation';

export interface NormalizedProfileSource {
  username: string;
  profileUrl: string;
  rssUrl: string;
}

const LETTERBOXD_SHORT_LINK_PATTERN = /(?:https?:\/\/)?boxd\.it\/([a-zA-Z0-9]+)/i;

export function isLetterboxdShortLink(raw: string): boolean {
  return LETTERBOXD_SHORT_LINK_PATTERN.test(raw.trim());
}

export async function resolveLetterboxdShortLink(
  raw: string,
  fetchImpl: typeof fetch = fetch
): Promise<string> {
  const match = raw.trim().match(LETTERBOXD_SHORT_LINK_PATTERN);
  if (!match?.[1]) {
    return raw;
  }

  const response = await fetchImpl(`https://boxd.it/${match[1]}`, {
    redirect: 'follow',
    headers: {
      'User-Agent': 'ReelStory/0.1.0 (Open Source Movie Storyteller)',
    },
  });

  if (!response.ok) {
    throw new Error(`Unable to resolve Letterboxd short link "${raw}" (HTTP ${response.status}).`);
  }

  return response.url || raw;
}

export function normalizeLetterboxdInput(raw: string): NormalizedProfileSource {
  const result = ProfileInputSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(`Invalid Letterboxd profile or username: ${raw}`);
  }
  return result.data;
}
