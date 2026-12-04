// 7 Wonders as a host takes it (11 §2, 12 §7): the built bundle verified against its manifest and loaded in both
// adapters, whose load refuses a pack with a withdrawn member (extensionPoints) before reading anything else; then
// the same seeded game played in both. The other tests import src, so only this one sees what the host sees.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "@effect/vitest";
import { compareAdapters, makeKit, playRandom } from "@boardcore/testkit";
import { defaultLoader } from "@boardcore/runtime-quickjs/default-loader";

const dist = new URL("../dist/", import.meta.url);
const manifest: unknown = JSON.parse(readFileSync(new URL("manifest.json", dist), "utf8"));
const bundle = readFileSync(new URL("bundle.mjs", dist), "utf8");
const kit = makeKit({ quickjs: defaultLoader });
const seats = ["red", "blue", "green"].map((seat) => ({ seat, team: null }));

describe("the built bundle", () => {
  it("loads in both adapters and plays the same game in each", async () => {
    const pack = await kit.verify(manifest, bundle);
    expect(await kit.loadFault(pack, "trusted")).toBe("loaded");
    expect(await kit.loadFault(pack, "sandboxed")).toBe("loaded");
    const trusted = await kit.load(pack, "trusted");
    const sandboxed = await kit.load(pack, "sandboxed");
    try {
      // Both adapters failing alike would compare equal, so the game must also really be played: not
      // suspended by a pack fault, and past its first plies.
      for (const handle of [trusted, sandboxed]) {
        const { match, hashes } = playRandom(handle, { seats, maxPlies: 80 });
        expect(match.data.suspended ?? null).toBeNull();
        expect(hashes.length).toBeGreaterThan(20);
      }
      expect(compareAdapters(trusted, sandboxed, { seats, maxPlies: 80 }).firstDifference).toBeNull();
    } finally {
      trusted.dispose();
      sandboxed.dispose();
    }
  });
});
