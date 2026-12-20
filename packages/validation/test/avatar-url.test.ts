import { describe, expect, it } from "bun:test";
import { verifiedLetterboxdAvatarUrl } from "../src";

describe("verified Letterboxd avatar URLs", () => {
  it("accepts the Letterboxd image hosts over https", () => {
    for (const url of [
      "https://a.ltrbxd.com/resized/avatar/upload/1/shard/avtr-0-80-0-80-crop.jpg",
      "https://secure.gravatar.com/avatar/abc?size=80",
    ]) {
      expect(verifiedLetterboxdAvatarUrl(url)).toBe(url);
    }
  });

  it("rejects other hosts, insecure schemes, and missing values", () => {
    for (const url of [
      null,
      undefined,
      "",
      "https://letterboxd.com/dave/avatar/70/",
      "http://a.ltrbxd.com/avatar.jpg",
      "https://example.com/avatar.jpg",
      "not a url",
    ]) {
      expect(verifiedLetterboxdAvatarUrl(url)).toBeNull();
    }
  });
});
