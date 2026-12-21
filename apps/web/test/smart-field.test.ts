import { describe, expect, it } from "bun:test";
import { routeSmartFieldInput, shareTargetInput } from "../src/lib/smart-field";

describe("routeSmartFieldInput", () => {
  it("routes profiles and usernames", () => {
    expect(routeSmartFieldInput("https://letterboxd.com/dave/")).toEqual({
      kind: "profile",
      username: "dave",
    });
    expect(routeSmartFieldInput("@Dave")).toEqual({
      kind: "profile",
      username: "dave",
    });
  });

  it("routes reviews and diary entries with a derived title", () => {
    expect(
      routeSmartFieldInput("https://letterboxd.com/dave/film/past-lives-2023/"),
    ).toEqual({
      kind: "review",
      username: "dave",
      filmSlug: "past-lives-2023",
      title: "Past Lives",
    });
    expect(
      routeSmartFieldInput(
        "https://letterboxd.com/dave/film/past-lives-2023/2/",
      ),
    ).toMatchObject({ kind: "review", entryNumber: 2 });
  });

  it("routes film pages", () => {
    expect(
      routeSmartFieldInput("https://letterboxd.com/film/dune-2021/"),
    ).toEqual({
      kind: "film",
      filmSlug: "dune-2021",
      title: "Dune",
    });
  });

  it("refuses short links without resolving them", () => {
    expect(routeSmartFieldInput("https://boxd.it/abc123")).toMatchObject({
      kind: "short-link",
    });
  });

  it("flags hostile input separately from invalid input", () => {
    expect(
      routeSmartFieldInput("https://letterboxd.com.evil.test/dave/"),
    ).toMatchObject({
      kind: "hostile",
    });
    expect(routeSmartFieldInput("not a link at all")).toMatchObject({
      kind: "invalid",
    });
    expect(routeSmartFieldInput("")).toMatchObject({ kind: "invalid" });
  });
});

describe("shareTargetInput", () => {
  it("prefers the url parameter", () => {
    expect(
      shareTargetInput(
        "?url=https%3A%2F%2Fletterboxd.com%2Fdave%2F&text=hello",
      ),
    ).toBe("https://letterboxd.com/dave/");
  });

  it("extracts a URL from shared text", () => {
    expect(
      shareTargetInput(
        "?text=Check%20this%20https%3A%2F%2Fletterboxd.com%2Fdave%2Ffilm%2Fdune-2021%2F%20out",
      ),
    ).toBe("https://letterboxd.com/dave/film/dune-2021/");
  });

  it("returns plain text when no URL is embedded", () => {
    expect(shareTargetInput("?text=%40dave")).toBe("@dave");
  });

  it("returns null when nothing is shared", () => {
    expect(shareTargetInput("")).toBeNull();
    expect(shareTargetInput("?foo=bar")).toBeNull();
  });
});
