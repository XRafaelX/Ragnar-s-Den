/* Three feat automations (2027-01-01): Dragon Fear's roar (its save DC, on
   the Breath Weapon card), Inspiring Leader's speech after a rest (2014 and
   2024), and the hit points a feat's +1 Constitution gives when the feat is
   added or removed on the sheet. Feat texts checked against Xanathar's
   Guide and both Player's Handbooks. */
import { test } from "node:test";
import assert from "node:assert/strict";
import * as H from "../js/core/helpers.js";
import { newCharacter, ensureShape } from "../js/core/character.js";
import { featDef, emptyPicks, applyFeatPicks } from "../js/core/feat-picks.js";
import { dragonFearDc, speechTempHp } from "../js/core/feats-2024.js";
import { characterReminders } from "../js/core/reminders.js";

function char(level, abilities = {}, hp = {}){
  const c = newCharacter("Feat tester");
  c.classes = [{ name: "Sorcerer", level }];
  c.race = "Dragonborn";
  Object.assign(c.abilities, { str: 8, dex: 14, con: 15, int: 10, wis: 16, cha: 18 }, abilities);
  ensureShape(c);
  c.hp = Object.assign({ max: 32, current: 32, temp: 0 }, hp);
  return c;
}
/* A feat added on the sheet, with its picks. */
function give(c, name, picks = {}){
  const feat = { id: "f" + c.feats.length, name };
  c.feats.push(feat);
  return { feat, hp: H.giveFeatPicks(c, feat, { ...emptyPicks(featDef(name)), ...picks }) };
}
const hold = (c, name, picks) => c.feats.push({ id: "h" + c.feats.length, name, ...(picks ? { picks } : {}) });
function remove(c, feat){
  H.takeFeatBack(c, feat);
  c.feats = c.feats.filter((f) => f !== feat);
}

/* ---- Dragon Fear ---- */
test("Dragon Fear: the roar's DC is 8 + proficiency + Charisma, whatever ability the feat raised", () => {
  const c = char(5);
  assert.equal(dragonFearDc(c), 0, "no feat, no roar");
  give(c, "Dragon Fear", { ability: "con" });
  assert.equal(dragonFearDc(c), 15);
  c.abilities.cha = 20;
  assert.equal(dragonFearDc(c), 16);
  c.classes[0].level = 9;
  assert.equal(dragonFearDc(c), 17, "proficiency +4");
  assert.match(featDef("Dragon Fear").description, /DC 8 \+ your proficiency bonus \+ your Charisma modifier/);
});

/* ---- Inspiring Leader ---- */
test("Inspiring Leader: level plus Charisma, or the ability the 2024 feat raised", () => {
  const c = char(5);
  assert.equal(speechTempHp(c), 0);
  hold(c, "Inspiring Leader");
  assert.equal(speechTempHp(c), 9, "2014: 5 + 4");
  const wise = char(5);
  hold(wise, "Inspiring Leader (2024)", { ability: "wis" });
  assert.equal(speechTempHp(wise), 8, "2024 with Wisdom: 5 + 3");
  const both = char(5);
  hold(both, "Inspiring Leader (2024)", { ability: "cha" });
  both.classes.push({ name: "Bard", level: 2 });
  assert.equal(speechTempHp(both), 11, "the character level, not one class's");
});

test("Inspiring Leader: after each rest, keeping the higher temporary hit points, with the allies' number in the log", () => {
  const c = char(5);
  hold(c, "Inspiring Leader (2024)", { ability: "cha" });
  const short = H.shortRest(c);
  assert.equal(c.hp.temp, 9);
  assert.match(H.shortRestNote(short), /Inspiring Leader: 9 temporary HP each, for you and up to five allies\./);
  c.hp.temp = 12;
  H.shortRest(c);
  assert.equal(c.hp.temp, 12, "the higher one stays");
  const long = H.longRest(c);
  assert.equal(c.hp.temp, 9, "a long rest ends the old ones first");
  assert.match(H.longRestNote(long), /Inspiring Leader: 9 temporary HP each/);
  const none = char(5);
  assert.doesNotMatch(H.longRestNote(H.longRest(none)), /Inspiring/);
  assert.equal(none.hp.temp, 0);
});

test("Inspiring Leader (2024): the Remember card says the number", () => {
  const c = char(5);
  hold(c, "Inspiring Leader (2024)", { ability: "cha" });
  const r = characterReminders(c).find((x) => x.name === "Inspiring Leader (2024)");
  assert.equal(r.line, "After each rest, your speech gives you and five allies 9 temporary HP");
});

/* ---- Hit points from a feat's Constitution ---- */
test("a feat that raises the Constitution modifier gives 1 hit point a level, and removing it takes them back", () => {
  const c = char(5, {}, { max: 32, current: 20 });
  const { feat, hp } = give(c, "Dragon Fear", { ability: "con" });
  assert.deepEqual([hp, c.abilities.con, c.hp.max, c.hp.current], [5, 16, 37, 25]);
  assert.equal(H.featHpBack(c, feat), 5);
  remove(c, feat);
  assert.deepEqual([c.abilities.con, c.hp.max, c.hp.current], [15, 32, 25], "the wounds don't change");
  // At full health the hit points come down with the maximum.
  const full = char(5), got = give(full, "Dragon Fear", { ability: "con" });
  remove(full, got.feat);
  assert.deepEqual([full.hp.max, full.hp.current], [32, 32]);
});

test("no hit points when the modifier stays, for another ability, or at 20", () => {
  const even = char(5, { con: 16 });
  assert.equal(give(even, "Dragon Fear", { ability: "con" }).hp, 0);
  assert.equal(even.hp.max, 32);
  const cha = char(5, { cha: 15 });
  assert.equal(give(cha, "Dragon Fear", { ability: "cha" }).hp, 0);
  const top = char(5, { con: 20 }), g = give(top, "Dragon Fear", { ability: "con" });
  assert.deepEqual([g.hp, top.abilities.con, H.featHpBack(top, g.feat)], [0, 20, 0]);
});

test("removing a feat counts the level and Constitution of that moment", () => {
  // Con 16 to 17, then 18 from a later increase (its level-up gave the hit
  // points): without the feat it's 17, one lower for each of the 6 levels.
  const c = char(5, { con: 16 }), { feat } = give(c, "Dragon Fear", { ability: "con" });
  c.abilities.con = 18; c.classes[0].level = 6; c.hp.max = 50; c.hp.current = 50;
  assert.equal(H.featHpBack(c, feat), 6);
  remove(c, feat);
  assert.deepEqual([c.abilities.con, c.hp.max, c.hp.current], [17, 44, 44]);
});

test("a feat from a level-up, the wizard or before this change leaves the hit points alone", () => {
  const c = char(5), feat = { id: "x", name: "Dragon Fear" };
  c.feats.push(feat);
  applyFeatPicks(c, feat, { ...emptyPicks(featDef("Dragon Fear")), ability: "con" });
  assert.equal(c.hp.max, 32);
  assert.equal(H.featHpBack(c, feat), 0);
  remove(c, feat);
  assert.deepEqual([c.abilities.con, c.hp.max], [15, 32]);
});

test("0 hit points stay 0, and a Wild Shape form keeps its own", () => {
  const down = char(5, {}, { max: 32, current: 0 });
  give(down, "Dragon Fear", { ability: "con" });
  assert.deepEqual([down.hp.max, down.hp.current], [37, 0]);
  const wolf = char(5, {}, { max: 32, current: 11 });
  wolf.wildShape = { form: "Wolf", max: 11, normal: 32 };
  give(wolf, "Dragon Fear", { ability: "con" });
  assert.deepEqual([wolf.hp.max, wolf.hp.current], [37, 11]);
});

test("undoing a level gained before the feat leaves the feat's hit points for the levels that remain", () => {
  const c = char(5), { feat } = give(c, "Dragon Fear", { ability: "con" });
  // The level-up's undo: the class level, then that level's own 6.
  c.classes[0].level = 4; c.hp.max -= 6;
  H.featHpOnUndo(c);
  assert.equal(c.hp.max, 32 + 5 - 6 - 1);
  assert.equal(feat.applied.conHp.level, 4);
  // A level gained after the feat has it in its own hit points.
  c.classes[0].level = 5; c.hp.max += 7;
  c.classes[0].level = 4; c.hp.max -= 7;
  H.featHpOnUndo(c);
  assert.equal(c.hp.max, 30);
  remove(c, feat);
  assert.equal(c.hp.max, 26, "32 less the undone level's 6");
});

test("a saved character keeps what the feat gave", () => {
  const c = char(5), { feat } = give(c, "Dragon Fear", { ability: "con" });
  const back = ensureShape(JSON.parse(JSON.stringify(c))) || c;
  const f = back.feats.find((x) => x.id === feat.id);
  assert.deepEqual(f.applied.conHp, { mod: 1, level: 5 });
  assert.equal(H.featHpBack(back, f), 5);
});
