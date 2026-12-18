import { test } from "node:test";
import assert from "node:assert/strict";
import { demo, sampleTrust } from "../lib/data";
import { ranked, pathText, distance } from "../lib/model";
test("rank by reciprocity first, then score", () => {
  const m = demo.matches;
  assert.deepEqual(
    ranked(
      [{ ...m[4], rank: 1 }, m[1], m[0]],
      "",
      "All",
      "Recommended",
      demo.names,
    ).map((x) => x.partner),
    ["sara", "hamza", "noor"],
  );
});
test("exclude missing targets while keeping one-way proposals", () => {
  assert.equal(
    ranked(demo.matches, "", "Proposal available", "Nearest", demo.names)
      .length,
    5,
  );
  assert.equal(distance(null), "Distance unavailable");
});
test("disconnected members retain zero trust", () => {
  const t = sampleTrust("amna");
  assert.equal(t.score, 0);
  assert.match(pathText(t.path, demo.names, "ali"), /No directed/);
  assert.equal(
    pathText(sampleTrust("hamza").path, demo.names, "ali"),
    "You → Sara Ahmed → Hamza Khan",
  );
});
