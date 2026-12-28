import test from "node:test";
import assert from "node:assert/strict";
import { respond, starters } from "../lib/assistant";

test("Guided search uses offers for learning and wants for teaching", () => {
  for (const [message, kind] of [
    ["Find a teacher", "offer"],
    ["Find learners", "want"],
  ] as const) {
    const prompt = respond(message);
    assert.equal(prompt.asking, kind);
    const results = respond("C++", prompt);
    assert.deepEqual(results.search, { type: kind, keyword: "C++", offset: 0 });
    assert.deepEqual(respond("What about Node.js?", results).search, {
      type: kind,
      keyword: "Node.js",
      offset: 0,
    });
  }
});

test("Natural language searches preserve skills and strip request phrasing", () => {
  for (const query of [
    "I want to learn React",
    "Who can teach me React?",
    "Find React lessons",
    "Show me React",
    "Search for React",
    "I'd like to learn React",
  ]) {
    assert.deepEqual(
      respond(query).search,
      { type: "offer", keyword: "React", offset: 0 },
      query,
    );
  }
  for (const query of [
    "I can teach Python",
    "Find learners for Python",
    "I teach Python",
    "Who wants to learn Python?",
  ]) {
    assert.deepEqual(
      respond(query).search,
      { type: "want", keyword: "Python", offset: 0 },
      query,
    );
  }
});

test("SkillLoop help works offline and answers contextual questions", () => {
  const credit = respond("What is the benefit of skill credit?");
  assert.match(credit.text, /starts with one credit/);
  assert.match(respond("How do I earn them?", credit).text, /learner marks/);
  assert.match(respond("How are matches find?").text, /70%/);
  assert.match(
    respond("Why not?", respond("How do matches work?")).text,
    /published/,
  );
  assert.equal(
    respond("What about credits?", respond("Find React")).topic,
    "credit",
  );
  assert.deepEqual(respond("React").prompts, [
    "Find React",
    "I can teach React",
  ]);
  assert.equal(
    respond("Find someone to teach me React").search?.keyword,
    "React",
  );
  assert.match(respond("How are AI suggestions different?").text, /interests/);
  assert.match(respond("Why zero?", respond("trust score")).text, /refresh/);
  assert.match(respond("Can I share files?").text, /5 MiB/);
  assert.equal(respond("How do I reset my password?").link, "/account");
  assert.match(respond("How do I vouch?").text, /completed/);
  for (const q of starters) assert.equal(respond(q).search, undefined);
});

test("Questions, unknown input and sensitive text are not used as search queries", () => {
  for (const q of [
    "How do I cancel a swap?",
    "How do I delete my account?",
    "Find my password",
    "Show me my messages",
    "Find me alice@example.org",
    "Find " + "a".repeat(90),
    "unrelated questions",
    "<script>alert(1)</script>",
  ])
    assert.equal(respond(q).search, undefined, q);
  assert.equal(
    respond("a@example.com", respond("Find learners")).search,
    undefined,
  );
});
