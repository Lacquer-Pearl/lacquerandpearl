import assert from "node:assert/strict";
import test from "node:test";
import { canAcceptCommission, earnedAchievements, GIFT_ID, storyOrder, VISITOR_ID } from "../src/lib/workshopStory.ts";

test("the gift and visitor keep their identity, requested materials and reward", () => {
  const gift = storyOrder("man", "gift");
  const visitor = storyOrder("woman", "visitor");
  assert.equal(gift.id, GIFT_ID);
  assert.equal(visitor.id, VISITOR_ID);
  assert.equal(gift.patron.presentation, "feminine");
  assert.equal(visitor.patron.presentation, "masculine");
  assert.equal(gift.reward, 0);
  assert.ok(visitor.reward > 0);
  assert.equal(visitor.motifs.cloudLine, 1);
  assert.equal(visitor.pearl, "abalone");
});

test("the first finish opens a motif and each seal pays once", () => {
  const art = { scores: { sand: 84 }, commissionId: GIFT_ID };
  assert.deepEqual(earnedAchievements(art, []), ["first"]);
  assert.deepEqual(earnedAchievements(art, ["first"]), []);
  const royal = { scores: { sand: 85 }, commissionId: VISITOR_ID };
  assert.deepEqual(earnedAchievements(royal, ["first"]), ["polish", "patron"]);
  assert.deepEqual(earnedAchievements(royal, ["first", "polish", "patron"]), []);
});

test("only the current tutorial commission opens until the visitor's delivery is read", () => {
  for (const chapter of ["gift", "visitor", "ending"]) {
    assert.equal(canAcceptCommission({ chapter }, "random-order"), false);
    const story = { apprentice: "woman", chapter };
    assert.equal(canAcceptCommission(story, GIFT_ID), chapter === "gift");
    assert.equal(canAcceptCommission(story, VISITOR_ID), chapter === "visitor");
    assert.equal(canAcceptCommission(story, "random-order"), chapter === "ending");
    for (const id of [GIFT_ID, VISITOR_ID, "random-order"]) {
      assert.equal(canAcceptCommission({ ...story, delivery: true }, id), false);
    }
  }
});

test("split dialogue keeps old save positions and both languages in step", async () => {
  const { storyDialogue } = await import("../src/lib/storyDialogue.ts");
  for (const [chapter, delivery, lastGroup] of [["gift", false, 3], ["gift", true, 11], ["visitor", false, 3], ["visitor", true, 2]]) {
    const ko = storyDialogue(chapter, delivery, "ko", "주문", 440);
    const en = storyDialogue(chapter, delivery, "en", "Order", 440);
    assert.deepEqual(ko.map(p => [p.line, p.shot]), en.map(p => [p.line, p.shot]));
    assert.deepEqual([...new Set(ko.map(p => p.line))], Array.from({ length: lastGroup + 1 }, (_, i) => i));
    assert.ok(ko.every((p, i) => p.text && (!i || p.line >= ko[i - 1].line)));
    if (chapter === "visitor") {
      assert.equal(ko[0].shot, "knock");
      assert.equal(ko.filter(p => p.shot === "face").length, 1);
      if (delivery) {
        assert.ok(ko.findIndex(p => p.shot === "moonlight") < ko.findIndex(p => p.shot === "face"));
        assert.equal(ko.at(-1).shot, "survey");
      } else {
        assert.equal(ko.at(-1).shot, "face");
        assert.ok(ko.some(p => p.text.includes("440닢이나")));
      }
    }
  }
});

test("each workshop title has five levels and the final progress bar caps at full", async () => {
  const { WORKSHOP_LEVELS, reputationLevel } = await import("../src/lib/reputation.ts");
  for (const [i, title] of WORKSHOP_LEVELS.entries()) {
    const next = WORKSHOP_LEVELS[i + 1];
    const span = next ? next.rep - title.rep : title.rep - WORKSHOP_LEVELS[i - 1].rep;
    for (let level = 1; level <= 5; level++) {
      const rep = title.rep + (level - 1) * span / 5;
      const progress = reputationLevel(rep);
      assert.equal(progress.level, level);
      assert.equal(progress.ratio, progress.maxed ? 1 : 0);
      assert.equal(reputationLevel(rep + span / 5 - 1).level, level);
    }
  }
  assert.equal(reputationLevel(10000).ratio, 1);
});
