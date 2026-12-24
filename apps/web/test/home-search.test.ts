import { describe, expect, it } from "bun:test";
import { classifyHomeSearch } from "../src/lib/home-search";

describe("classifyHomeSearch", () => {
  it("treats plain text as a film search", () => {
    expect(classifyHomeSearch("Past Lives")).toEqual({
      kind: "films",
      query: "Past Lives",
    });
    expect(classifyHomeSearch("  Solaris 1972  ")).toEqual({
      kind: "films",
      query: "Solaris 1972",
    });
  });

  it("recognizes Letterboxd profile URLs and usernames", () => {
    expect(classifyHomeSearch("https://letterboxd.com/Dave/")).toEqual({
      kind: "profile",
      username: "dave",
    });
    expect(classifyHomeSearch("letterboxd.com/dave")).toEqual({
      kind: "profile",
      username: "dave",
    });
    expect(classifyHomeSearch("@Dave")).toEqual({
      kind: "profile",
      username: "dave",
    });
  });

  it("routes film and review links to the existing Letterboxd handler", () => {
    expect(
      classifyHomeSearch("https://letterboxd.com/film/past-lives-2023/"),
    ).toEqual({
      kind: "link",
      raw: "https://letterboxd.com/film/past-lives-2023/",
    });
    expect(
      classifyHomeSearch("https://letterboxd.com/dave/film/past-lives-2023/"),
    ).toEqual({
      kind: "link",
      raw: "https://letterboxd.com/dave/film/past-lives-2023/",
    });
  });

  it("returns plain messages for unsupported or unsafe links", () => {
    expect(classifyHomeSearch("https://boxd.it/abc123")).toEqual({
      kind: "message",
      message:
        "Short links cannot be opened here. Paste the full Letterboxd URL.",
    });
    expect(
      classifyHomeSearch("https://letterboxd.com.evil.test/dave/"),
    ).toEqual({
      kind: "message",
      message: "That link is not a trusted Letterboxd URL.",
    });
  });

  it("returns null for empty input", () => {
    expect(classifyHomeSearch("   ")).toBeNull();
  });
});
