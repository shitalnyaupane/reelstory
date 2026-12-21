import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";

mock.module("server-only", () => ({}));

const { GET } = await import("../src/app/api/v1/letterboxd/avatar/route");

const originalFetch = globalThis.fetch;
let fetchMock: ReturnType<typeof mock>;

function avatarRequest(url: string | null) {
  const query = url === null ? "" : `?url=${encodeURIComponent(url)}`;
  return new Request(`http://localhost/api/v1/letterboxd/avatar${query}`);
}

function imageResponse(bytes = new Uint8Array([1, 2, 3, 4])) {
  return new Response(bytes, {
    status: 200,
    headers: {
      "Content-Type": "image/jpeg",
      "Content-Length": String(bytes.byteLength),
    },
  });
}

beforeEach(() => {
  fetchMock = mock(async () => imageResponse());
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("Letterboxd avatar proxy", () => {
  it("rejects hosts outside the verified image allow-list", async () => {
    for (const url of [
      "https://example.com/avatar.jpg",
      "https://letterboxd.com/user/avatar/70/",
      "http://a.ltrbxd.com/avatar.jpg",
    ]) {
      const response = await GET(avatarRequest(url));
      expect(response.status).toBe(400);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a missing url", async () => {
    const response = await GET(avatarRequest(null));
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("proxies a verified Letterboxd avatar with caching", async () => {
    const url =
      "https://a.ltrbxd.com/resized/avatar/upload/1/2/7/8/8/7/2/shard/avtr-0-80-0-80-crop.jpg";
    const response = await GET(avatarRequest(url));
    const [input, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];

    expect(response.status).toBe(200);
    expect(input).toBe(url);
    expect(new Headers(init.headers).get("accept")).toBe("image/*");
    expect(init.redirect).toBe("error");
    expect(response.headers.get("content-type")).toBe("image/jpeg");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("cache-control")).toContain("max-age=86400");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(
      new Uint8Array([1, 2, 3, 4]),
    );
  });

  it("rejects upstream responses that are not images", async () => {
    globalThis.fetch = mock(
      async () =>
        new Response("<html></html>", {
          status: 200,
          headers: { "Content-Type": "text/html" },
        }),
    ) as unknown as typeof fetch;

    const response = await GET(
      avatarRequest("https://secure.gravatar.com/avatar/abc"),
    );
    expect(response.status).toBe(502);
  });

  it("rejects avatars larger than the size cap", async () => {
    const oversized = new Uint8Array(2 * 1024 * 1024 + 1);
    globalThis.fetch = mock(async () =>
      imageResponse(oversized),
    ) as unknown as typeof fetch;

    const response = await GET(
      avatarRequest("https://secure.gravatar.com/avatar/abc"),
    );
    expect(response.status).toBe(413);
  });

  it("maps upstream failures to a safe error", async () => {
    globalThis.fetch = mock(async () => {
      throw new Error("network down");
    }) as unknown as typeof fetch;

    const response = await GET(
      avatarRequest("https://a.ltrbxd.com/resized/avatar.jpg"),
    );
    expect(response.status).toBe(502);
    expect(JSON.stringify(await response.json())).not.toContain("network down");
  });
});
