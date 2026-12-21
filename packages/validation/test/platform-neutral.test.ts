import { describe, expect, it } from "bun:test";

const PACKAGES = [
  "validation",
  "renderer",
  "templates",
  "movie-providers",
  "ui-tokens",
  "profile-import",
];

async function libFor(name: string): Promise<string[]> {
  const file = new URL(`../../${name}/tsconfig.json`, import.meta.url);
  const config = JSON.parse(await Bun.file(file).text());
  return config.compilerOptions?.lib ?? [];
}

describe("platform-neutral packages", () => {
  for (const name of PACKAGES) {
    it(`${name} does not compile against the DOM lib`, async () => {
      const lib = await libFor(name);
      expect(lib.map((value: string) => value.toLowerCase())).not.toContain(
        "dom",
      );
      expect(lib.map((value: string) => value.toLowerCase())).not.toContain(
        "dom.iterable",
      );
    });
  }
});
