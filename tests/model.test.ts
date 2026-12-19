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
import { query, tags, visiblePins, Listing } from "../lib/listings";
test("normalize tags and reject extra, blank or duplicate entries", () => {
  assert.deepEqual(tags(" Art, JS, CSS "), ["art", "js", "css"]);
  for (const t of ["a,b,c,d", "a,,b", "Art,art"]) assert.throws(() => tags(t));
});
test("nearest requires a location and rounds search coordinates", () => {
  const form = new FormData();
  form.set("sort", "nearest");
  assert.throws(() => query(form));
  assert.match(query(form, { lat: 10.123456, lon: 0 }), /lat=10.123&lon=0.000/);
});
test("pins ignore missing, mismatched or off-page locations", () => {
  const row = { id: "a", title: "Art", lat: 1, lon: 2 } as Listing;
  const pin = { id: "a", title: "Art", position: { lat: 1, lng: 2 } };
  assert.deepEqual(visiblePins([row], [pin, { ...pin, id: "b" }]), [pin]);
  assert.deepEqual(visiblePins([{ ...row, lat: null }], [pin]), []);
  assert.deepEqual(
    visiblePins([row], [{ ...pin, position: { lat: 1.01, lng: 2 } }]),
    [],
  );
});
import { credentials, profileFields } from "../lib/account";
test("email and UTF-8 password validation match account constraints", () => {
  const fields = new FormData();
  fields.set("email", "bad");
  fields.set("password", "x".repeat(10));
  assert.throws(() => credentials(fields));
  fields.set("email", "test@example.com");
  fields.set("password", "é".repeat(36));
  assert.equal(credentials(fields).email, "test@example.com");
  fields.set("password", "é".repeat(37));
  assert.throws(() => credentials(fields));
});
test("reject blank names, long names and bios above 160 characters", () => {
  const fields = new FormData();
  for (const name of [" ", "a".repeat(81)]) {
    fields.set("displayName", name);
    assert.throws(() => profileFields(fields));
  }
  fields.set("displayName", " Alex ");
  fields.set("bio", "b".repeat(160));
  assert.equal(profileFields(fields).displayName, "Alex");
  fields.set("bio", "b".repeat(161));
  assert.throws(() => profileFields(fields));
});
import { actions, box, merge, Trade } from "../lib/trades";
test("actions respect sender, recipient and terminal states", () => {
  const pending = { sender: "a", recipient: "b", status: "pending" } as Trade;
  assert.deepEqual(actions(pending, "a"), ["Withdraw"]);
  assert.deepEqual(actions(pending, "b"), ["Accept", "Decline"]);
  assert.equal(box(pending, "a"), "Sent");
  assert.equal(box(pending, "b"), "Incoming");
  for (const user of ["a", "b"]) {
    assert.deepEqual(actions({ ...pending, status: "accepted" }, user), [
      "Complete",
      "Cancel",
    ]);
    assert.deepEqual(actions({ ...pending, status: "completed" }, user), [
      "Vouch",
    ]);
    for (const status of ["withdrawn", "declined", "cancelled"] as const)
      assert.deepEqual(actions({ ...pending, status }, user), []);
  }
  assert.deepEqual(actions({ ...pending, status: "accepted" }, "c"), []);
});
test("merge history without duplicate live events, lost precision or read-state regression", () => {
  const events = [
    { id: "9007199254740993", read_at: "today" },
    { id: "9", read_at: null },
  ];
  assert.deepEqual(
    merge(events, [
      { id: "9007199254740992", read_at: null },
      { id: events[0].id, read_at: null },
    ]),
    [events[1], { id: "9007199254740992", read_at: null }, events[0]],
  );
});
