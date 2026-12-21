import { describe, expect, it } from "bun:test";
import { GET } from "../src/app/share/route";

function locationFor(query: string): URL {
  const response = GET(new Request(`http://localhost/share?${query}`));
  return new URL(response.headers.get("location") ?? "");
}

describe("share target route", () => {
  it("forwards valid Letterboxd links for client routing", () => {
    const profile = locationFor("url=https%3A%2F%2Fletterboxd.com%2Fdave%2F");
    expect(profile.pathname).toBe("/");
    expect(profile.searchParams.get("share")).toBe(
      "https://letterboxd.com/dave/",
    );

    const review = locationFor(
      "url=https%3A%2F%2Fletterboxd.com%2Fdave%2Ffilm%2Fdune-2021%2F",
    );
    expect(review.searchParams.get("share")).toBe(
      "https://letterboxd.com/dave/film/dune-2021/",
    );
  });

  it("extracts a URL from shared text", () => {
    const target = locationFor(
      "text=Look%20at%20https%3A%2F%2Fletterboxd.com%2Ffilm%2Fpast-lives-2023%2F",
    );
    expect(target.searchParams.get("share")).toBe(
      "https://letterboxd.com/film/past-lives-2023/",
    );
  });

  it("reports short links, hostile hosts and invalid input without forwarding them", () => {
    expect(
      locationFor("url=https%3A%2F%2Fboxd.it%2Fabc").searchParams.get(
        "shareNotice",
      ),
    ).toBe("short-link");
    expect(
      locationFor(
        "url=https%3A%2F%2Fletterboxd.com.evil.test%2Fdave%2F",
      ).searchParams.get("shareNotice"),
    ).toBe("hostile");
    expect(locationFor("url=not-a-link").searchParams.get("shareNotice")).toBe(
      "invalid",
    );
    expect(locationFor("").searchParams.get("shareNotice")).toBe("empty");
  });
});
