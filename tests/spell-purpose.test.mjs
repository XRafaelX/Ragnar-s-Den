/* What each spell is for on the Spells tab: js/data/spell-purpose.js
   against the catalog, in both editions, and js/core/spell-purpose.js. */
import test from "node:test";
import assert from "node:assert/strict";
import { SPELL_DATA } from "../js/data/spells.js";
import { SPELL_DATA_2024 } from "../js/data/spells-2024.js";
import { SPELL_PURPOSES, SPELL_LINES, SPELL_LINES_2024 } from "../js/data/spell-purpose.js";
import { spellPurpose, spellShortLine, spellTiming, catalogPurpose } from "../js/core/spell-purpose.js";
import { setSpellEdition, spellFromCatalog } from "../js/core/spell-edition.js";

// (Read before any test switches the edition, which swaps entries in place.)
const BOOK_2014 = Object.fromEntries(Object.entries(SPELL_DATA).filter(([, d]) => !d.custom));
const rows = (table) => Object.entries(table).flatMap(([purpose, lines]) => Object.entries(lines).map(([name, line]) => ({ purpose, name, line })));
const PURPOSES = ["attack", "heal", "protect", "control", "explore"];

test("every catalog spell has one purpose and one line", () => {
  const all = rows(SPELL_LINES), names = all.map((r) => r.name);
  assert.deepEqual(Object.keys(SPELL_LINES), PURPOSES);
  assert.equal(new Set(names).size, names.length, "no spell under two purposes");
  assert.deepEqual(Object.keys(BOOK_2014).filter((n) => !names.includes(n)), [], "no spell without a line");
  assert.deepEqual(names.filter((n) => !BOOK_2014[n]), [], "no line for a spell that isn't there");
});

test("the 2024 book: its new spells have a line, the rest keep the shared one or their own", () => {
  const own = rows(SPELL_LINES_2024), names = own.map((r) => r.name);
  assert.equal(new Set(names).size, names.length);
  assert.deepEqual(names.filter((n) => !SPELL_DATA_2024[n]), [], "only 2024 spells");
  assert.deepEqual(Object.keys(SPELL_DATA_2024).filter((n) => !BOOK_2014[n] && !names.includes(n)), [], "every new spell");
  const shared = Object.fromEntries(rows(SPELL_LINES).map((r) => [r.name, r]));
  own.forEach((r) => { if(shared[r.name]) assert.ok(shared[r.name].line !== r.line || shared[r.name].purpose !== r.purpose, r.name + ": says the same as the shared line"); });
});

test("lines are short, plain and agree with the summary's numbers", () => {
  const check = (r, summary) => {
    assert.match(r.line, /^[A-Z]/, r.name + ": starts with a capital");
    assert.ok(r.line.length <= 60, r.name + ": " + r.line.length + " characters");
    assert.ok(!/[;–—]|\.$/.test(r.line), r.name + ": plain text, no full stop");
    assert.ok(!/\b(STR|DEX|CON|INT|WIS|CHA|HP|DC|ft|lb|vs)\b/.test(r.line), r.name + ": no shorthand");
    const text = summary.replace(/,/g, "") + (r.name === "Resurrection" ? " 100" : "");   // ("a century")
    (r.line.match(/\d+/g) || []).forEach((n) => assert.ok(text.includes(n), r.name + ": " + n + " isn't in the summary"));
  };
  // (Prayer of Healing's 10 minutes are its casting time.)
  const full = (d) => d.summary + " " + d.castingTime;
  const own = new Set(rows(SPELL_LINES_2024).map((r) => r.name));
  rows(SPELL_LINES).forEach((r) => {
    check(r, full(BOOK_2014[r.name]));
    if(SPELL_DATA_2024[r.name] && !own.has(r.name)) check(r, full(SPELL_DATA_2024[r.name]));
  });
  rows(SPELL_LINES_2024).forEach((r) => check(r, full(SPELL_DATA_2024[r.name])));
});

test("healing spells are under Heal", () => {
  const healing = Object.keys(BOOK_2014).filter((n) => /^(A creature( you (touch|can see))?|Up to six creatures[^.]*?) (each )?regains? /.test(BOOK_2014[n].summary));
  assert.ok(healing.includes("Cure Wounds") && healing.includes("Mass Healing Word") && healing.length >= 6, healing.join(", "));
  healing.forEach((n) => assert.equal(spellPurpose(n), "heal", n));
});

test("the lookup follows the edition on screen", () => {
  try{
    setSpellEdition("2014");
    assert.match(spellShortLine("Barkskin", SPELL_DATA.Barkskin), /16/);
    assert.equal(spellPurpose("Conjure Celestial"), "attack");
    assert.equal(catalogPurpose("Divine Smite"), null, "a 2024 spell isn't there");
    setSpellEdition("2024");
    assert.match(spellShortLine("Barkskin", SPELL_DATA.Barkskin), /17/);
    assert.equal(spellPurpose("Conjure Celestial"), "heal");
    assert.equal(spellPurpose("Divine Smite"), "attack");
    assert.equal(spellPurpose("Silvery Barbs"), "protect", "a spell the 2024 book doesn't have");
  } finally { setSpellEdition("2014"); }
});

test("a homebrew spell, a picked purpose and a rewritten description", () => {
  assert.equal(spellPurpose("Ragnar's Roar", { name: "Ragnar's Roar" }), "other");
  assert.equal(spellPurpose("Ragnar's Roar", { purpose: "control" }), "control");
  assert.equal(spellPurpose("Fireball", { purpose: "explore" }), "explore", "the player's pick wins");
  assert.equal(spellPurpose("Fireball", { purpose: "nonsense" }), "attack");
  assert.equal(spellPurpose("constructor"), "other");
  assert.equal(spellShortLine("Ragnar's Roar", { summary: "Deafen everyone within 1.5 miles. They hate it." }), "Deafen everyone within 1.5 miles");
  [["All creatures in a 20 ft. radius take 3d6 fire damage. Dex save halves.", "All creatures in a 20 ft. radius take 3d6 fire damage"],
    ["Make a small effect, e.g. a spark.", "Make a small effect, e.g. a spark"],
    ["Boom! Everyone falls.", "Boom!"], ["A first line\nand its details.", "A first line"], ["No full stop", "No full stop"], ["Reaches 30 ft.", "Reaches 30 ft"]]
    .forEach(([summary, line]) => assert.equal(spellShortLine("Ragnar's Roar", { summary }), line));
  assert.equal(spellShortLine("Ragnar's Roar", {}), "");
  const mine = spellFromCatalog("Fireball", SPELL_DATA.Fireball);
  assert.equal(spellShortLine("Fireball", mine), "Blast a large area with fire");
  mine.summary = "My table's fireball is blue. Same damage.";
  assert.equal(spellShortLine("Fireball", mine), "My table's fireball is blue");
  assert.equal(spellPurpose("Melf's Acid Arrow"), "attack", "a book name the catalog lists under its SRD name");
});

test("timing tags: only when it isn't an ordinary action", () => {
  assert.equal(spellTiming("1 action"), null);
  assert.equal(spellTiming(""), null);
  assert.deepEqual(spellTiming("1 bonus action"), { when: "bonus", label: "Bonus action" });
  assert.deepEqual(spellTiming("1 reaction"), { when: "reaction", label: "Reaction" });
  assert.deepEqual(spellTiming("10 minutes"), { when: "long", label: "10 minutes" });
  [BOOK_2014, SPELL_DATA_2024].forEach((t) => Object.entries(t).forEach(([n, d]) => {
    assert.equal(!spellTiming(d.castingTime), d.castingTime === "1 action", n + ": " + d.castingTime);
  }));
});

test("the purposes: five to pick from and Other, each with a label", () => {
  assert.deepEqual(SPELL_PURPOSES.map((p) => p.id), [...PURPOSES, "other"]);
  SPELL_PURPOSES.forEach((p) => assert.ok(p.label, p.id));
});
