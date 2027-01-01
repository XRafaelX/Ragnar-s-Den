/* Searching by name (js/core/search.js), what every search box matches
   with: what it forgives, which match comes first, the names it suggests,
   and that every entry of every catalog is found by its own name. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { plainText, searchFor, bestFirst, closestNames } from "../js/core/search.js";
import { SPELL_DATA, buildSpellGroups } from "../js/data/spells.js";
import { MONSTER_DATA, MONSTER_GROUPS } from "../js/data/monsters.js";
import { FEATS_CATALOG } from "../js/data/feats.js";
import { spellSection } from "../js/render/panels/spell-picker.js";

const rank = (name, q) => searchFor(q).rank(name);
const spells = (q) => Object.keys(SPELL_DATA).filter((n) => rank(n, q) !== -1);

test("plain text: capitals, accents, apostrophes and hyphens don't count, letters of any alphabet do", () => {
  assert.equal(plainText("Hunter's Mark"), "hunters mark");
  assert.equal(plainText("Hunter\u2019s  Mark"), "hunters mark", "a phone's curly apostrophe");
  assert.equal(plainText("Half-Elf (Variant)"), "half elf variant");
  assert.equal(plainText("Selûne"), "selune");
  assert.equal(plainText("Weapon, +1"), "weapon +1");
  assert.equal(plainText("CR 1/4"), "cr1/4");
  assert.equal(plainText("Antipathy/Sympathy"), "antipathy sympathy");
  assert.equal(plainText("Σπαθί του Ήλιου"), "σπαθι του ηλιου", "a homebrew name in Greek");
  assert.equal(plainText(null), "");
});

test("a name is found whatever the apostrophes, hyphens, spaces and word order", () => {
  [["Hunter's Mark", "hunters mark"], ["Hunter's Mark", "hunter\u2019s mark"], ["Half-Elf", "half elf"], ["Half-Elf", "halfelf"],
   ["Longsword", "long sword"], ["Battle Master", "battlemaster"], ["Chain Mail", "chainmail"], ["Counterspell", "counter spell"],
   ["Lawful Good", "lawful good"]].forEach(([name, q]) => assert.equal(rank(name, q), 0, q));
  assert.equal(rank("Magic Missile", "missile magic"), 0, "the whole name, in another order");
  assert.equal(rank("Jim's Magic Missile", "missile magic"), 2);
  assert.equal(rank("Magic Missile", "missile fire"), -1);
  assert.equal(rank(["Plate", "Plate armor"], "plate armor"), 0, "by another name it goes by");
  assert.equal(rank("Ήλιος", "ηλιος"), 0);
});

test("the best match ranks first: the whole name, its start, the start of a word, inside a word", () => {
  assert.deepEqual(["Fire Bolt", "Wall of Fire", "Create Bonfire", "Light"].map((n) => rank(n, "fire")), [1, 2, 3, -1]);
  assert.equal(rank("Fire", "fire"), 0);
  assert.ok(searchFor("  ").empty && searchFor("'").empty && rank("Light", "") === 0, "nothing typed shows everything");
  const groups = [{ label: "1", items: ["Jim's Magic Missile", "Magic Missile"] }, { label: "2", items: ["Light"] }, { label: "3", items: ["Fear", "Cause Fear"] }];
  assert.deepEqual(bestFirst(groups, searchFor("magic missile").rank).map((g) => g.items), [["Magic Missile", "Jim's Magic Missile"]]);
  const two = [{ label: "1", items: ["Cause Fear"] }, { label: "3", items: ["Fear"] }];
  assert.deepEqual(bestFirst(two, searchFor("fear").rank).map((g) => g.label), ["3", "1"], "the group with the best match leads");
  assert.deepEqual(two.map((g) => g.label), ["1", "3"], "the lists passed in stay as they were");
});

test("spells: only the name counts", () => {
  assert.deepEqual(spells("fly"), ["Fly"]);
  assert.deepEqual(spells("sleep"), ["Sleep"]);
  assert.ok(spells("ball").includes("Fireball"));
  ["necromancy", "concentration", "paladin"].forEach((q) => assert.deepEqual(spells(q), [], q));
  assert.equal(spellSection("x", "x", {}, {}).searchText, undefined, "no details to fall back on");
});

test("every spell, monster and feat comes first when its whole name is typed, apostrophes or not", () => {
  const lists = { spells: buildSpellGroups(), monsters: MONSTER_GROUPS, feats: { all: FEATS_CATALOG.map((f) => f.name) } };
  Object.entries(lists).forEach(([what, groups]) => {
    const asked = Object.entries(groups).map(([label, items]) => ({ label, items }));
    new Set(Object.values(groups).flat()).forEach((name) => {
      [name.toLowerCase(), name.replace(/['\u2019]/g, "")].forEach((q) => assert.equal(bestFirst(asked, searchFor(q).rank)[0].items[0], name, what + ": " + q));
    });
  });
});

test("the details: every word must start a word, numbers and short words whole", () => {
  const has = (text, q) => searchFor(q).mentions(text);
  assert.ok(has("Criminal Deception, Stealth", "stealth") && has("Hag fiend CR 5 Medium", "fiend cr 5"));
  assert.ok(!has("Dragon CR 10 Huge", "cr 1") && !has("Elk CR 1/4 Large", "cr 1") && has("Elk CR 1/4 Large", "cr 1/4"));
  assert.ok(!has("lasts during the day", "ring"), "ring isn't in during");
  const cr5 = Object.keys(MONSTER_DATA).filter((n) => has(n + " CR " + MONSTER_DATA[n].cr + " " + (MONSTER_DATA[n].notes || ""), "cr 5"));
  assert.ok(cr5.length > 5 && cr5.every((n) => MONSTER_DATA[n].cr === "5"), cr5.join());
  assert.ok(searchFor("vision").hasWords("Darkvision 60 feet"), "the boxes that read the whole text look inside words too");
});

test("suggestions: a slip of the finger or a plural, and nothing when nothing is close", () => {
  const all = Object.keys(SPELL_DATA), monsters = Object.keys(MONSTER_DATA);
  assert.equal(closestNames(all, "magic missle")[0], "Magic Missile");
  assert.equal(closestNames(all, "fierball")[0], "Fireball");
  assert.equal(closestNames(monsters, "gobiln")[0], "Goblin");
  assert.equal(closestNames(monsters, "brown baer")[0], "Brown Bear", "two letters swapped in a short word");
  assert.equal(closestNames(monsters, "zombies")[0], "Zombie");
  assert.deepEqual(closestNames(["Torch", "Rope"], "torches"), ["Torch"]);
  assert.ok(closestNames(all, "fierball").length <= 3);
  ["zzzz", "", "necromancy"].forEach((q) => assert.deepEqual(closestNames(all, q), [], q));
});
