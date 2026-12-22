import { describe, expect, it } from "bun:test";
import manifest from "../src/app/manifest";

describe("web app manifest", () => {
  const value = manifest();

  it("declares a GET share target for url and text", () => {
    expect(value.share_target).toEqual({
      action: "/share",
      method: "GET",
      params: { url: "url", text: "text" },
    });
  });

  it("declares installable icons", () => {
    const sizes = (value.icons ?? []).map((icon) => icon.sizes);
    expect(sizes).toContain("192x192");
    expect(sizes).toContain("512x512");
  });

  it("uses the darkroom theme", () => {
    expect(value.theme_color).toBe("#F6F2EA");
    expect(value.background_color).toBe("#F6F2EA");
    expect(value.display).toBe("standalone");
  });
});
