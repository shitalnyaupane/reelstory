import "server-only";

const WARM_WIDTH = 384;

export async function warmHeroPoster(posterUrl: string): Promise<void> {
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const port = process.env.PORT ?? "3000";
  const endpoint = new URL(`http://127.0.0.1:${port}/_next/image`);
  endpoint.searchParams.set("url", posterUrl);
  endpoint.searchParams.set("w", String(WARM_WIDTH));
  endpoint.searchParams.set("q", "75");

  try {
    const response = await fetch(endpoint, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return;
    await response.arrayBuffer();
  } catch {
  }
}
