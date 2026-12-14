import { NextRequest, NextResponse } from 'next/server';
import {
  normalizeLetterboxdInput,
  resolveLetterboxdShortLink,
} from '@reelstory/profile-import';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const usernameOrUrl = searchParams.get('username') || searchParams.get('url');

  if (!usernameOrUrl) {
    return NextResponse.json(
      { error: 'Username or Letterboxd URL is required' },
      { status: 400 }
    );
  }

  try {
    const resolvedInput = await resolveLetterboxdShortLink(usernameOrUrl);
    const { username, rssUrl } = normalizeLetterboxdInput(resolvedInput);

    const response = await fetch(rssUrl, {
      headers: {
        'User-Agent': 'ReelStory/0.1.0 (Open Source Movie Storyteller)',
        Accept: 'application/rss+xml, application/xml, text/xml',
      },
      next: { revalidate: 300 },
    });

    if (!response.ok) {
      if (response.status === 404) {
        return NextResponse.json(
          { error: `Letterboxd profile "${username}" not found or has no public RSS feed.` },
          { status: 404 }
        );
      }
      return NextResponse.json(
        { error: `Failed to fetch Letterboxd feed (HTTP ${response.status})` },
        { status: response.status }
      );
    }

    const xmlText = await response.text();

    return new NextResponse(xmlText, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
        'X-Letterboxd-Username': encodeURIComponent(username),
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to normalize profile URL' },
      { status: 400 }
    );
  }
}

