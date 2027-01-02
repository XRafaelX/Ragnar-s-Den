/* The Cast button's rules (js/core/cast.js): every way a spell can be cast
   now, what each one costs, and the concentration it starts and ends. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { castOptions, usualWay, castSpell, castEffect, castEnds, needsConcentration, concentrateOnCast } from "../js/core/cast.js";
import { sorceryActions } from "../js/core/sorcerer.js";
import { kiActions } from "../js/core/monk.js";
import { optionSetDef } from "../js/data/class-options.js";
import { spellAtLevel } from "../js/core/spell-scaling.js";
import { newCharacter, ensureShape } from "../js/core/character.js";
import { featureSpells, characterResources, startConcentration, effectOn, longRest, spellHeldBy, patronSpells } from "../js/core/helpers.js";
import { armedSmite, landSmite, characterSmiteSpells } from "../js/core/smites.js";
import { classKnownSpells, spellNeedsPreparing, preparedState, setUseAllSpells } from "../js/core/spells-known.js";
import { lunarFreeUsed, useLunarFree, setLunarPhase } from "../js/core/sorcerer.js";
import { applySpellSlots } from "../js/levelup/levelup.js";
import { useSpellsOf, characterSpellEdition } from "../js/core/spell-edition.js";
import { SPELL_DATA, catalogSpellName } from "../js/data/spells.js";
import { SPELL_DATA_2024 } from "../js/data/spells-2024.js";
import { CLASS_RESOURCES, SUBCLASS_RESOURCES } from "../js/data/resources.js";
import { CLASS_PROGRESSION, SUBCLASSES } from "../js/data/progression.js";
import { INVOCATIONS } from "../js/data/invocations.js";

const ABIL = { str: 10, dex: 14, con: 14, int: 16, wis: 16, cha: 16 };
const spell = (name, more) => { const d = SPELL_DATA[catalogSpellName(name)]; return Object.assign({ id: name, name, level: d.level, ritual: d.ritual, concentration: d.concentration, prepared: false }, more); };
function make(classes, more){
  const c = Object.assign(newCharacter("Caster"), { race: "Human", abilities: { ...ABIL }, classes: classes.map(([name, level, subclass = "", extra]) => Object.assign({ name, level, subclass }, extra)) }, more);
  applySpellSlots(c); ensureShape(c); useSpellsOf(c);
  return c;
}
const granted = (c, name) => featureSpells(c).find((f) => f.name === name) || null;
const both = (c, name) => ({ sp: c.spells.find((s) => s.name === name) || null, fs: granted(c, name) });
const options = (c, name) => castOptions(c, both(c, name));
const labels = (c, name) => { const o = options(c, name); return o && o.ways.map((w) => w.label + (w.left ? ", " + w.left : "")); };
const cast = (c, name, id) => { const o = both(c, name), w = castOptions(c, o).ways; return castSpell(c, o, id ? w.find((x) => x.id === id) : w[0]); };
const used = (c, key) => characterResources(c).find((r) => r.key === key).used;

test("a prepared spell: every slot of its level or higher, lowest first, and the slot is spent", () => {
  const c = make([["Cleric", 5]], { spells: [spell("Cure Wounds", { prepared: true }), spell("Spirit Guardians", { prepared: true })] });
  assert.deepEqual(labels(c, "Cure Wounds"), ["1st-level slot, 4 left", "2nd-level slot, 3 left", "3rd-level slot, 2 left"]);
  assert.deepEqual(cast(c, "Cure Wounds"), { log: "Cast with a 1st-level slot.", ended: "" });
  assert.equal(c.spellcasting.slots[1].used, 1);
  assert.deepEqual(cast(c, "Cure Wounds", "slot3"), { log: "Cast with a 3rd-level slot.", ended: "" });
  assert.equal(c.spellcasting.slots[3].used, 1);
  assert.deepEqual(labels(c, "Spirit Guardians"), ["3rd-level slot, 1 left"]);
  cast(c, "Spirit Guardians");
  assert.deepEqual(options(c, "Spirit Guardians"), { ways: [], problem: "No spell slots of 3rd level or higher left." });
  assert.equal(c.concentration.name, "Spirit Guardians");
});

test("concentration: a new spell ends the old one, the same one again doesn't say so", () => {
  const c = make([["Cleric", 5]], { spells: [spell("Bless", { prepared: true }), spell("Cure Wounds", { prepared: true })] });
  startConcentration(c, "Guidance");
  assert.equal(castEnds(c, "Bless", c.spells[0]).name, "Guidance");
  assert.equal(castEnds(c, "Cure Wounds", c.spells[1]), null, "Cure Wounds needs none");
  assert.equal(cast(c, "Bless").ended, "Concentration on Guidance");
  assert.equal(cast(c, "Bless").ended, "");
  cast(c, "Cure Wounds");
  assert.equal(c.concentration.name, "Bless");
  assert.equal(c.spellcasting.slots[1].used, 3);
});

test("no button: an unprepared spell, a cantrip with nothing to track, a smite, a character without slots", () => {
  const c = make([["Cleric", 5]], { spells: [spell("Bless"), spell("Sacred Flame"), spell("Guidance")] });
  assert.equal(options(c, "Bless"), null);
  assert.equal(options(c, "Sacred Flame"), null);
  assert.deepEqual(labels(c, "Guidance"), [""], "a concentration cantrip has one way");
  cast(c, "Guidance");
  assert.equal(c.concentration.name, "Guidance");
  const p = make([["Paladin", 5]], { spells: [spell("Searing Smite", { prepared: true })] });
  assert.equal(options(p, "Searing Smite"), null);
  const f = make([["Fighter", 5]], { spells: [spell("Fireball")] });
  assert.equal(options(f, "Fireball"), null);
});

test("a warlock: pact slots, an arcanum once, and a multiclass's both kinds", () => {
  const c = make([["Warlock", 11, "The Fiend"]], { spells: [spell("Hex"), spell("Mass Suggestion", { arcanum: true })] });
  assert.deepEqual(labels(c, "Hex"), ["Pact slot (5th level), 3 left"]);
  assert.equal(cast(c, "Hex").log, "Cast with a pact slot (5th level).");
  assert.equal(c.spellcasting.pact.used, 1);
  assert.deepEqual(labels(c, "Mass Suggestion"), ["Free (Mystic Arcanum)"]);
  cast(c, "Mass Suggestion");
  assert.equal(used(c, "Warlock:mystic_arcanum_6"), 1);
  assert.deepEqual(options(c, "Mass Suggestion"), { ways: [], problem: "Used. It comes back after a long rest." });
  const m = make([["Warlock", 3], ["Sorcerer", 3]], { spells: [spell("Hex", { learnedBy: "Warlock" })] });
  assert.deepEqual(labels(m, "Hex"), ["1st-level slot, 4 left", "2nd-level slot, 2 left", "Pact slot (2nd level), 2 left"]);
});

test("rituals: a 2014 wizard's from the book, a cleric's when prepared, not a sorcerer's. Anyone's in 2024", () => {
  const R = "Ritual, 10 minutes longer", last = (c, n) => (labels(c, n) || []).slice(-1)[0];
  const w = make([["Wizard", 3]], { spells: [spell("Detect Magic"), spell("Find Familiar", { prepared: true })] });
  assert.deepEqual(labels(w, "Detect Magic"), [R], "unprepared: only as a ritual");
  assert.deepEqual(labels(w, "Find Familiar"), ["1st-level slot, 4 left", "2nd-level slot, 2 left", R]);
  assert.equal(cast(w, "Detect Magic").log, "Cast as a ritual.");
  assert.equal(w.concentration.name, "Detect Magic");
  assert.equal(w.spellcasting.slots[1].used, 0);
  const cl = make([["Cleric", 3]], { spells: [spell("Detect Magic")] });
  assert.equal(options(cl, "Detect Magic"), null);
  cl.spells[0].prepared = true;
  assert.equal(last(cl, "Detect Magic"), R);
  assert.notEqual(last(make([["Sorcerer", 3]], { spells: [spell("Detect Magic")] }), "Detect Magic"), R);
  assert.equal(last(make([["Sorcerer", 3, "", { edition: "2024" }]], { spells: [spell("Detect Magic")] }), "Detect Magic"), R);
  const b = make([["Barbarian", 3, "Path of the Totem Warrior"]]);
  assert.deepEqual(labels(b, "Beast Sense"), [R], "Spirit Seeker");
});

test("free casts: a feat's first, then the slots. A race's without slots is the only way", () => {
  const c = make([["Wizard", 4]], { feats: [{ id: "f", name: "Fey Touched", picks: { ability: "int", spells: ["Bless"] } }] });
  assert.deepEqual(labels(c, "Misty Step"), ["Free (Fey Touched)", "2nd-level slot, 3 left"]);
  assert.equal(cast(c, "Misty Step").log, "Cast without a slot (Fey Touched).");
  assert.deepEqual(labels(c, "Misty Step"), ["2nd-level slot, 3 left"]);
  assert.equal(labels(c, "Bless")[0], "Free (Fey Touched)", "the picked spell has its own");
  const gnome = make([["Wizard", 5]], { race: "Deep Gnome (Svirfneblin)", feats: [{ id: "f", name: "Svirfneblin Magic", picks: {} }] });
  assert.deepEqual(labels(gnome, "Blur"), ["Free (Svirfneblin Magic)"], "once with the feat, never with a slot");
  const sig = make([["Wizard", 20, "", { profPicks: { "class:Signature Spells@20": { slots: [["Fireball", "Fly"]], applied: {} } } }]], { spells: [spell("Fireball"), spell("Fly")] });
  assert.deepEqual(labels(sig, "Fly").slice(0, 2), ["Free (Wizard)", "3rd-level slot, 3 left"], "Signature Spells are always prepared");
  const init = make([["Fighter", 4]], { feats: [{ id: "f", name: "Magic Initiate", picks: { option: "Cleric", spells: ["Light", "Guidance", "Bless"] } }] });
  assert.deepEqual(labels(init, "Bless"), ["Free (Magic Initiate)"]);
  cast(init, "Bless");
  assert.deepEqual(options(init, "Bless"), { ways: [], problem: "Used. It comes back after a long rest." });
  const d = make([["Wizard", 5]], { race: "Dark Elf (Drow)" });
  assert.deepEqual(labels(d, "Darkness"), ["Free (Drow Magic)"]);
  const e = make([["Wizard", 5, "", { edition: "2024" }]], { race: "Elf (2024)" });
  e.racePicks.profPicks["race:Elven Lineage:pick"] = { slots: [["Drow"], ["Wisdom"]], applied: {} };
  assert.deepEqual(labels(e, "Darkness"), ["Free (Elven Lineage)", "2nd-level slot, 3 left", "3rd-level slot, 2 left"], "the 2024 elf may use slots too");
});

test("a feature's free casts count down, and points pay for a monk's", () => {
  const r = make([["Ranger", 15, "Fey Wanderer"]]);
  assert.equal(labels(r, "Misty Step")[0], "Free (Fey Wanderer), 3 left");
  cast(r, "Misty Step");
  assert.equal(used(r, "Ranger:misty_wanderer"), 1);
  const m = make([["Monk", 3, "Way of Shadow"]]);
  assert.deepEqual(labels(m, "Darkness"), ["2 ki, 3 left"]);
  assert.equal(cast(m, "Darkness").log, "Cast for 2 ki.");
  assert.equal(used(m, "Monk:ki"), 2);
  assert.equal(m.concentration.name, "Darkness");
  assert.deepEqual(options(m, "Darkness"), { ways: [], problem: "It costs 2 ki, and you have 1 left." });
  const sun = make([["Monk", 6, "Way of the Sun Soul", { edition: "2024" }]]);
  assert.match(labels(sun, "Burning Hands")[0], /^2 Focus/, "a 2024 monk pays Focus");
  const alch = make([["Artificer", 9, "Alchemist (2024)", { edition: "2024" }]]);
  assert.match(labels(alch, "Lesser Restoration")[0], /^Free \(Alchemist\)/, "no edition in the label");
  const g = make([["Fighter", 18, "Psi Warrior"]]);
  assert.deepEqual(labels(g, "Telekinesis").map((l) => l.replace(/, \d+ left/, "")), ["Free (Psi Warrior)", "1 Psionic Energy Die"]);
});

test("lunar phases: only the current phase's spell is free, at any level", () => {
  [5, 6].forEach((lv) => {
    const c = make([["Sorcerer", lv, "Lunar Sorcery"]], { lunarPhase: "New Moon" });
    assert.match(labels(c, "Ray of Sickness")[0], /^Free/);
    assert.doesNotMatch(labels(c, "Shield")[0], /^Free/, "the Full Moon's, sorcerer " + lv);
  });
});

test("at will: offered only when there's concentration to track, and Spell Mastery beside the slots", () => {
  const c = make([["Warlock", 15, "The Fiend", { invocations: [{ id: "a", name: "Shroud of Shadow" }, { id: "b", name: "Armor of Shadows" }, { id: "c", name: "Mire the Mind" }] }]]);
  assert.deepEqual(labels(c, "Invisibility"), ["At will"]);
  assert.equal(options(c, "Mage Armor"), null);
  // Once a day, and it still costs a warlock slot.
  assert.deepEqual(labels(c, "Slow"), ["Pact slot (5th level), once a day, 3 left"]);
  cast(c, "Slow");
  assert.equal(c.spellcasting.pact.used, 1);
  assert.equal(options(c, "Slow").problem, "Used. It comes back after a long rest.");
  const w = make([["Wizard", 18, "", { profPicks: { "class:Spell Mastery@18": { slots: [["Shield"], ["Misty Step"]], applied: {} } } }]], { spells: [spell("Shield", { prepared: true }), spell("Misty Step")] });
  assert.equal(labels(w, "Shield")[0], "At will");
  assert.equal(labels(w, "Shield")[1], "1st-level slot, 4 left");
  assert.equal(options(w, "Misty Step"), null, "mastered, but not prepared");
});

test("the 2024 Hunter's Mark goes on the Active effects card, free first", () => {
  const c = make([["Ranger", 5, "", { edition: "2024" }]]);
  assert.match(labels(c, "Hunter's Mark")[0], /^Free \(Ranger\), \d left$/);
  cast(c, "Hunter's Mark");
  assert.ok(effectOn(c, "hunters_mark"));
  assert.deepEqual([c.concentration.effect, used(c, "Ranger:favored_enemy")], ["hunters_mark", 1]);
  startConcentration(c, "Fog Cloud");
  assert.ok(!effectOn(c, "hunters_mark"), "and off with the concentration");
});

test("a rage and a beast's shape stop it, with the reason", () => {
  const c = make([["Druid", 5], ["Barbarian", 1]], { spells: [spell("Cure Wounds", { prepared: true, learnedBy: "Druid" })] });
  c.rage = { active: true };
  assert.deepEqual(options(c, "Cure Wounds"), { ways: [], problem: "You can't cast spells while raging." });
  c.rage = { active: false }; c.wildShape = { name: "Wolf" };
  assert.equal(options(c, "Cure Wounds").problem, "You can't cast spells in this form.");
  delete c.wildShape;
  assert.ok(options(c, "Cure Wounds").ways.length);
});

test("Cast uses the spell's own level: a higher slot is only ever picked by the player", () => {
  const usual = (c, name) => { const w = usualWay(options(c, name).ways); return w && w.label; };
  const c = make([["Wizard", 5]], { spells: [spell("Magic Missile", { prepared: true }), spell("Detect Magic", { prepared: true })], feats: [{ id: "f", name: "Fey Touched", picks: { ability: "int", spells: ["Bless"] } }] });
  assert.equal(usual(c, "Magic Missile"), "1st-level slot");
  assert.equal(usual(c, "Bless"), "Free (Fey Touched)", "what costs nothing goes first");
  c.spellcasting.slots[1].used = 4;
  assert.equal(usual(c, "Magic Missile"), null, "only higher slots left: one has to be picked");
  assert.equal(usual(c, "Detect Magic"), "Ritual, 10 minutes longer", "a ritual costs no slot");
  const w = make([["Warlock", 11]], { spells: [spell("Hex")] });
  assert.equal(usual(w, "Hex"), "Pact slot (5th level)", "a pact slot is always the warlock's level");
  const m = make([["Warlock", 3], ["Sorcerer", 1]], { spells: [spell("Hex", { learnedBy: "Warlock" })] });
  assert.equal(usual(m, "Hex"), "1st-level slot");
});

test("use all my spells: every spell on the sheet can be cast, with a slot as always", () => {
  const c = make([["Cleric", 5]], { spells: [spell("Bless"), spell("Cure Wounds", { prepared: true })] });
  assert.equal(options(c, "Bless"), null, "not prepared");
  setUseAllSpells(c, true);
  assert.deepEqual(labels(c, "Bless"), labels(c, "Cure Wounds"));
  cast(c, "Bless");
  assert.equal(c.spellcasting.slots[1].used, 1);
  setUseAllSpells(c, false);
  assert.equal(options(c, "Bless"), null);
  // A ritual that isn't prepared, and a smite on the Smites card.
  const cleric = make([["Cleric", 3], ["Paladin", 5]], { spells: [spell("Detect Magic", { learnedBy: "Cleric" }), spell("Wrathful Smite", { learnedBy: "Paladin" })] });
  assert.deepEqual([options(cleric, "Detect Magic"), characterSmiteSpells(cleric).some((d) => d.name === "Wrathful Smite")], [null, false]);
  setUseAllSpells(cleric, true);
  assert.ok(labels(cleric, "Detect Magic").includes("Ritual, 10 minutes longer") && characterSmiteSpells(cleric).some((d) => d.name === "Wrathful Smite"));
  // What a feature wrote in the spellbook, without adding it to the sheet.
  const necro = make([["Wizard", 6, "School of Necromancy"]]);
  assert.equal(options(necro, "Animate Dead"), null);
  setUseAllSpells(necro, true);
  assert.deepEqual(labels(necro, "Animate Dead"), ["3rd-level slot, 3 left"]);
});

test("a pact slot above the spell's level: Cast's own choice for the warlock's spells only", () => {
  const usual = (c, name) => { const w = usualWay(options(c, name).ways); return w && w.label; };
  const spells = [spell("Magic Missile", { prepared: true, learnedBy: "Wizard" }), spell("Hex", { learnedBy: "Warlock" }), spell("Fireball", { prepared: true, learnedBy: "Wizard" })];
  const c = make([["Wizard", 5], ["Warlock", 5]], { spells, feats: [{ id: "f", name: "Fey Touched", picks: { ability: "int", spells: ["Bless"] } }] });
  assert.equal(usual(c, "Magic Missile"), "1st-level slot");
  c.spellcasting.slots[1].used = 4;
  assert.equal(usual(c, "Magic Missile"), null, "a wizard's spell: the 3rd-level pact slot has to be picked");
  assert.ok(labels(c, "Magic Missile").includes("Pact slot (3rd level), 2 left"), "it's still offered");
  assert.equal(usual(c, "Hex"), "Pact slot (3rd level)", "the warlock's own spell");
  c.spellcasting.slots[3].used = 2;
  assert.equal(usual(c, "Fireball"), "Pact slot (3rd level)", "at the spell's own level it's no upcast");
  cast(c, "Bless"); // (the feat's free cast)
  assert.equal(usual(c, "Bless"), null, "a feat's spell is no class's");
  // Untagged spells (an older sheet): the classes that have them on their list.
  c.spells.forEach((s) => { delete s.learnedBy; s.prepared = true; });
  assert.equal(usual(c, "Magic Missile"), null);
  assert.equal(usual(c, "Hex"), "Pact slot (3rd level)");
  // With pact slots only, they're what every spell is cast with.
  const w = make([["Warlock", 5]], { feats: [{ id: "f", name: "Fey Touched", picks: { ability: "cha", spells: ["Bless"] } }] });
  cast(w, "Bless");
  assert.equal(usual(w, "Bless"), "Pact slot (3rd level)");
});

test("the tiles: a short name and what's left, for every kind of way", () => {
  const tiles = (c, name) => options(c, name).ways.map((w) => w.tile.join(": "));
  const w = make([["Wizard", 5]], { spells: [spell("Detect Magic", { prepared: true })], feats: [{ id: "f", name: "Fey Touched", picks: { ability: "int", spells: ["Bless"] } }] });
  assert.deepEqual(tiles(w, "Detect Magic"), ["1st: 4 left", "2nd: 3 left", "3rd: 2 left", "Ritual: +10 minutes"]);
  assert.equal(tiles(w, "Bless")[0], "Free: Fey Touched");
  assert.deepEqual(tiles(make([["Warlock", 3], ["Sorcerer", 1]], { spells: [spell("Hex", { learnedBy: "Warlock" })] }), "Hex"), ["1st: 2 left", "2nd: Pact, 2 left"]);
  assert.deepEqual(tiles(make([["Monk", 3, "Way of Shadow"]]), "Darkness"), ["2 ki: 3 left"]);
  assert.equal(tiles(make([["Ranger", 15, "Fey Wanderer"]]), "Misty Step")[0], "Free: Fey Wanderer, 3 left");
});

test("what a spell does at the level picked, and when a higher slot is a waste", () => {
  const c = make([["Wizard", 5]], { spells: [spell("Magic Missile", { prepared: true }), spell("Web", { prepared: true }), spell("Fireball", { prepared: true })] });
  const says = (name) => { const ways = options(c, name).ways; return ways.map((w) => castEffect(name, SPELL_DATA[name].level, ways, w)); };
  assert.deepEqual(says("Magic Missile"), [3, 4, 5].map((n, i) => "At " + ["1st", "2nd", "3rd"][i] + " level: " + n + " darts, 1d4 + 1 force damage each."));
  assert.deepEqual(says("Web"), ["A higher slot adds nothing to this spell.", "At 3rd level: the same as at 2nd level."]);
  assert.deepEqual(says("Fireball"), [""], "one level only: nothing to compare");
  // Spells that grow in steps.
  assert.equal(spellAtLevel("Spiritual Weapon", 2, 3), "At 3rd level: 1d8 + your spellcasting modifier force damage. The same as at 2nd level.");
  assert.equal(spellAtLevel("Hex", 1, 4), "At 4th level: lasts up to 8 hours. The same as at 3rd level.");
  assert.equal(spellAtLevel("My Own Spell", 1, 2), "", "a homebrew spell: no claim");
});

test("a second click spends nothing: the slot, the points or the free cast is gone", () => {
  const c = make([["Cleric", 1]], { spells: [spell("Cure Wounds", { prepared: true })] });
  c.spellcasting.slots[1].used = 1;
  const o = both(c, "Cure Wounds"), w = castOptions(c, o).ways[0];
  assert.ok(castSpell(c, o, w));
  assert.equal(castSpell(c, o, w), null);
  assert.equal(c.spellcasting.slots[1].used, 2);
  const m = make([["Monk", 3, "Way of Shadow"]]), mo = both(m, "Darkness"), mw = castOptions(m, mo).ways[0];
  assert.ok(castSpell(m, mo, mw));
  assert.equal(castSpell(m, mo, mw), null, "1 ki left of 2");
  assert.equal(used(m, "Monk:ki"), 2);
  // An invocation that costs its daily use and a slot: neither goes without the other.
  const k = make([["Warlock", 5, "The Fiend", { invocations: [{ id: "c", name: "Mire the Mind" }] }]]), ko = both(k, "Slow"), kw = castOptions(k, ko).ways[0];
  k.spellcasting.pact.used = k.spellcasting.pact.max;
  assert.equal(castSpell(k, ko, kw), null);
  assert.equal(characterResources(k).find((r) => (r.casts || []).includes("Slow")).used, 0);
});

test("a spell from two sources: everything either one allows", () => {
  const c = make([["Warlock", 5, "The Fiend", { invocations: [{ id: "a", name: "Mask of Many Faces" }] }]], { race: "Firbolg" });
  assert.deepEqual(labels(c, "Disguise Self"), ["At will", "Free (Firbolg Magic)"]);
  // The domain's spell with slots, the monk's with ki.
  const t = make([["Cleric", 5, "Trickery Domain"], ["Monk", 3, "Way of Shadow"]]);
  assert.deepEqual(labels(t, "Pass without Trace"), ["2 ki, 3 left", "2nd-level slot, 3 left", "3rd-level slot, 2 left"]);
  assert.equal(featureSpells(t).filter((f) => f.name === "Pass without Trace").length, 1, "still listed once");
  const a = make([["Artificer", 5, "Cartographer", { edition: "2024" }]]);
  const ff = labels(a, "Faerie Fire");
  assert.match(ff[0], /^Free/);
  assert.match(ff[1], /^1st-level slot/, "always prepared too");
});

test("sorcery points can pay instead of a slot, and never by themselves", () => {
  const P = (n, left) => n + " sorcery point" + (n === 1 ? "" : "s") + ", " + left + " left";
  const dark = make([["Sorcerer", 3, "Shadow Magic"]]);
  assert.deepEqual(labels(dark, "Darkness"), ["2nd-level slot, 2 left", P(2, 3)]);
  assert.equal(usualWay(options(dark, "Darkness").ways).label, "2nd-level slot");
  assert.equal(cast(dark, "Darkness", "Sorcerer:sorcery_points").log, "Cast for 2 sorcery points.");
  assert.equal(dark.concentration.name, "Darkness");
  [["Aberrant Mind"], ["Aberrant Sorcery", { edition: "2024" }]].forEach(([sub, ed]) => {
    const at = (lv) => make([["Sorcerer", lv, sub, ed]]);
    assert.ok(!labels(at(5), "Arms of Hadar").some((l) => /point/.test(l)), sub + ": from Psionic Sorcery, level 6");
    assert.equal(labels(at(6), "Arms of Hadar").slice(-1)[0], P(1, 6), sub);
    assert.equal(labels(at(6), "Hunger of Hadar").slice(-1)[0], P(3, 6), sub + ": as many as the spell's level");
  });
});

test("Fey Reinforcements and Dragon Companion: the spell without concentration, for a minute", () => {
  [["Ranger", 11, "Fey Wanderer", null, "Summon Fey"], ["Ranger", 11, "Fey Wanderer", { edition: "2024" }, "Summon Fey"], ["Sorcerer", 18, "Draconic Sorcery", { edition: "2024" }, "Summon Dragon"]].forEach(([cls, lv, sub, ed, name]) => {
    const c = make([[cls, lv, sub, ed]]), o = both(c, name), got = castOptions(c, o);
    assert.equal(got.skip, "1 minute", cls);
    startConcentration(c, "Fog Cloud");
    const done = castSpell(c, o, got.ways[0], got.skip);
    assert.match(done.log, /It lasts 1 minute, without concentration\.$/);
    assert.deepEqual([done.ended, c.concentration.name], ["", "Fog Cloud"], "what you concentrate on goes on");
  });
  const other = make([["Cleric", 5]], { spells: [spell("Bless", { prepared: true })] });
  assert.ok(!("skip" in options(other, "Bless")));
});

test("a lunar phase's free cast is used once for each phase, and back after a long rest", () => {
  const c = make([["Sorcerer", 6, "Lunar Sorcery"]], { lunarPhase: "Full Moon" });
  assert.equal(labels(c, "Shield")[0], "Free (Lunar Sorcery)");
  cast(c, "Shield");
  assert.match(labels(c, "Shield")[0], /^1st-level slot/);
  assert.ok(lunarFreeUsed(c), "its button on Vitals is off too");
  setLunarPhase(c, "New Moon");
  assert.equal(useLunarFree(c), true, "the next phase has its own, cast from Vitals here");
  assert.match(labels(c, "Ray of Sickness")[0], /^1st-level slot/);
  setLunarPhase(c, "Crescent Moon");
  assert.match(labels(c, "Color Spray")[0], /^Free/);
  setLunarPhase(c, "Full Moon");
  longRest(c);
  assert.match(labels(c, "Shield")[0], /^Free/);
});

test("Find Familiar brings the familiar back at full hit points", () => {
  const c = make([["Wizard", 3]], { spells: [spell("Find Familiar", { prepared: true })], companions: { familiar: { hp: [0], choice: "Owl" } } });
  cast(c, "Find Familiar", "ritual");
  assert.deepEqual(c.companions.familiar, { hp: [], choice: "Owl" }, "the same form, its hit points filled in again");
});

test("a counter without a limit shows no number, and a race's free cast is named by its trait", () => {
  const d = make([["Druid", 20]]);
  characterResources(d).forEach((r) => assert.ok(r.max > 0 || r.max === Infinity, r.key));
  const all = featureSpells(d).concat(featureSpells(make([["Druid", 20, "", { edition: "2024" }]])));
  all.forEach((fs) => { const o = castOptions(d, { fs }); if(o) o.ways.forEach((w) => assert.doesNotMatch(w.label + w.left + w.tile.join(" "), /Infinity/, fs.name)); });
  assert.deepEqual(labels(make([["Wizard", 5]], { race: "Dark Elf (Drow)" }), "Faerie Fire"), ["Free (Drow Magic)"]);
});

test("Svirfneblin Magic's spells can still be learned or prepared as a class's own", () => {
  const c = make([["Wizard", 5]], { race: "Deep Gnome (Svirfneblin)", feats: [{ id: "f", name: "Svirfneblin Magic", picks: {} }], spells: [spell("Blur", { prepared: true })] });
  assert.equal(labels(c, "Blur")[0], "Free (Svirfneblin Magic)");
  assert.match(labels(c, "Blur")[1], /^2nd-level slot/);
  assert.equal(granted(c, "Blur").limited, true);
});

test("a ritual of a multiclass: any of its classes that has the spell and casts rituals", () => {
  const c = make([["Sorcerer", 3], ["Wizard", 3]], { spells: [spell("Detect Magic")] });
  assert.equal(labels(c, "Detect Magic").slice(-1)[0], "Ritual, 10 minutes longer");
});

test("a slot high enough that the spell needs no concentration leaves the old one alone", () => {
  const c = make([["Wizard", 11]], { spells: [spell("Bestow Curse", { prepared: true }), spell("Major Image", { prepared: true })] });
  startConcentration(c, "Haste");
  assert.deepEqual([3, 4, 5, 6].map((l) => !!castEnds(c, "Bestow Curse", c.spells[0], l)), [true, true, false, false]);
  assert.deepEqual(cast(c, "Bestow Curse", "slot5"), { log: "Cast with a 5th-level slot.", ended: "" });
  assert.equal(c.concentration.name, "Haste");
  cast(c, "Major Image", "slot6");
  assert.equal(c.concentration.name, "Haste");
  assert.equal(cast(c, "Major Image", "slot5").ended, "Concentration on Haste");
  // The 2024 Major Image already from a 4th-level slot, and a warlock 9's pact slots for the curse.
  const n = make([["Wizard", 11, "", { edition: "2024" }]], { spells: [spell("Major Image", { prepared: true })] });
  assert.deepEqual([3, 4].map((l) => needsConcentration("Major Image", n.spells[0], l)), [true, false]);
  const w = make([["Warlock", 9, "The Fiend"]], { spells: [spell("Bestow Curse")] });
  cast(w, "Bestow Curse");
  assert.equal(w.concentration, undefined);
});

test("a Zariel tiefling's smites: cast free, and waiting for the next hit", () => {
  const c = make([["Fighter", 5]], { race: "Tiefling (Zariel)" });
  assert.deepEqual(labels(c, "Searing Smite"), ["Free (Legacy of Avernus)"]);
  assert.equal(cast(c, "Searing Smite").log, "Cast without a slot (Legacy of Avernus). As a 2nd-level spell. It goes on your next hit.");
  assert.deepEqual([armedSmite(c).def.name, armedSmite(c).level, c.concentration.name], ["Searing Smite", 2, "Searing Smite"]);
  const hit = landSmite(c);
  assert.deepEqual([hit.qty, hit.die, hit.type], [2, 6, "fire"]);
  assert.deepEqual(options(c, "Searing Smite"), { ways: [], problem: "Used. It comes back after a long rest." });
  // A paladin who prepared it casts it with slots from the Smites card: here only the free one.
  const p = make([["Paladin", 5]], { race: "Tiefling (Zariel)", spells: [spell("Searing Smite", { prepared: true })] });
  assert.deepEqual(labels(p, "Searing Smite"), ["Free (Legacy of Avernus)"]);
  cast(p, "Searing Smite");
  assert.equal(options(p, "Searing Smite"), null);
  // In the 2024 rules it's cast right after the hit.
  const n = make([["Fighter", 5, "", { edition: "2024" }]], { race: "Tiefling (Zariel)" });
  if(characterSpellEdition(n) === "2024") assert.match(cast(n, "Searing Smite").log, /Add \dd6 fire damage to the hit\.$/);
});

test("a spell a feature wrote in the spellbook is cast with slots once it's prepared", () => {
  const c = make([["Wizard", 6, "School of Necromancy"]]);
  assert.equal(options(c, "Animate Dead"), null, "in the book, not prepared");
  c.spells.push(spell("Animate Dead", { learnedBy: "Wizard", prepared: true }));
  assert.deepEqual(labels(c, "Animate Dead"), ["3rd-level slot, 3 left"]);
});

test("the 2014 Magic Initiate: with slots too for your own class that knows its spells, else once a day", () => {
  const mi = (option, name) => ({ feats: [{ id: "f", name: "Magic Initiate", picks: { option, spells: ["Light", "Guidance", name] } }] });
  const own = make([["Sorcerer", 5]], mi("Sorcerer", "Shield"));
  assert.deepEqual(labels(own, "Shield"), ["Free (Magic Initiate)", "1st-level slot, 4 left", "2nd-level slot, 3 left", "3rd-level slot, 2 left"]);
  assert.match(granted(own, "Shield").note, /^Free once per long rest, or cast it with a spell slot\./);
  assert.deepEqual(labels(make([["Sorcerer", 5]], mi("Cleric", "Bless")), "Bless"), ["Free (Magic Initiate)"]);
  assert.deepEqual(labels(make([["Wizard", 5]], mi("Wizard", "Shield")), "Shield"), ["Free (Magic Initiate)"], "a wizard has to copy it into the book");
});

test("held: limited in one source, given in full by another", () => {
  const feats = [{ id: "a", name: "Svirfneblin Magic", picks: {} }, { id: "b", name: "Shadow Touched", picks: { ability: "int", spells: ["Disguise Self"] } }];
  [feats, feats.slice().reverse()].forEach((list) => assert.equal(spellHeldBy(make([["Wizard", 5]], { race: "Deep Gnome (Svirfneblin)", feats: list }), "Disguise Self"), "from Shadow Touched"));
  const only = make([["Wizard", 5]], { race: "Deep Gnome (Svirfneblin)", feats: [feats[0]], spells: [spell("Blur", { prepared: true })] });
  assert.equal(spellHeldBy(only, "Disguise Self"), "");
  assert.ok(classKnownSpells(only, "Wizard").spells.some((s) => (s.name || s) === "Blur"), "a wizard's own Blur counts as learned");
});

test("a patron's spell a feat really gives is the feat's, castable and held", () => {
  const c = make([["Warlock", 5, "The Archfey"]], { feats: [{ id: "f", name: "Fey Touched", picks: { ability: "cha", spells: ["Sleep"] } }] });
  assert.equal(granted(c, "Sleep").kind, "free");
  assert.equal(spellHeldBy(c, "Sleep"), "from Fey Touched");
  assert.deepEqual(labels(c, "Sleep"), ["Free (Fey Touched)", "Pact slot (3rd level), 2 left"]);
  assert.equal(granted(c, "Faerie Fire").kind, "expanded", "the others are still to learn");
  assert.equal(options(c, "Faerie Fire"), null);
  assert.ok(!patronSpells(c).some((f) => f.name === "Sleep") && patronSpells(c).some((f) => f.name === "Faerie Fire"), "the card offers what's left");
});

test("a patron's spell the race gives once a day is still one to learn", () => {
  [["Dark Elf (Drow)", "The Archfey", "Faerie Fire"], ["Tiefling (Mephistopheles)", "The Fiend", "Burning Hands"]].forEach(([race, patron, name]) => {
    const c = make([["Warlock", 5, patron]], { race }), human = make([["Warlock", 5, patron]]);
    const names = (x) => patronSpells(x).map((f) => f.name).sort();
    assert.equal(granted(c, name).limited, true, "from " + race);
    assert.deepEqual(names(c), names(human), patron + ": the whole list");
    const fs = patronSpells(c).find((f) => f.name === name);
    assert.deepEqual([fs.kind, fs.source, fs.className], ["expanded", patron, "Warlock"]);
    // Learned: the race's free cast, then the pact slots.
    c.spells.push(spell(name, { learnedBy: "Warlock" }));
    const ways = options(c, name).ways;
    assert.deepEqual([ways.length, ways[0].id === "pact3", ways[1].id], [2, false, "pact3"]);
  });
});

test("a 2014 druid's Beast Spells: druid spells only. A 2024 one's: any", () => {
  const at = (ed) => Object.assign(make([["Druid", 18, "", ed], ["Wizard", 2]], { spells: [spell("Cure Wounds", { prepared: true, learnedBy: "Druid" }), spell("Magic Missile", { prepared: true, learnedBy: "Wizard" })] }), { wildShape: { name: "Wolf" } });
  const c = at();
  assert.ok(options(c, "Cure Wounds").ways.length);
  assert.deepEqual(options(c, "Magic Missile"), { ways: [], problem: "In this form you can only cast your druid spells." });
  assert.ok(options(at({ edition: "2024" }), "Magic Missile").ways.length);
});

test("Find Familiar at will still has a button: it brings the familiar back", () => {
  const c = make([["Warlock", 3, "", { edition: "2024", invocations: [{ id: "p", name: "Pact of the Chain" }] }]], { companions: { familiar: { hp: [0] } } });
  assert.equal(labels(c, "Find Familiar")[0], "At will");
  cast(c, "Find Familiar");
  assert.deepEqual(c.companions.familiar.hp, []);
});

test("a lunar spell typed in small letters is still free only once", () => {
  const c = make([["Sorcerer", 6, "Lunar Sorcery"]], { lunarPhase: "Full Moon" });
  c.spells.push(Object.assign(spell("Shield"), { name: "shield" }));
  const o = { sp: c.spells[0], fs: granted(c, "Shield") }, first = () => castOptions(c, o).ways[0];
  assert.match(first().label, /^Free/);
  castSpell(c, o, first());
  assert.deepEqual(c.lunarFree, { "Full Moon": true });
  assert.match(first().label, /^1st-level slot/);
});

test("the 2024 Spell Mastery keeps its two spells prepared, uncounted. The 2014 one doesn't", () => {
  const mage = (edition, prepared) => make([["Wizard", 18, "", Object.assign({ profPicks: { "class:Spell Mastery@18": { slots: [["Magic Missile"], ["Invisibility"]], applied: {} } } }, edition && { edition })]],
    { spells: [spell("Magic Missile", { prepared }), spell("Invisibility", { prepared }), spell("Fireball", { prepared: true })] });
  const now = mage("2024", false);
  assert.deepEqual(labels(now, "Magic Missile").slice(0, 2), ["At will", "1st-level slot, 4 left"]);
  assert.equal(spellNeedsPreparing(now, now.spells[0]), false, "nothing to tick");
  assert.equal(preparedState(now, "Wizard").have, 1);
  assert.equal(preparedState(mage("2024", true), "Wizard").have, 1, "ticked before, still not counted");
  const old = mage("", false);
  assert.equal(options(old, "Magic Missile"), null);
  assert.equal(spellNeedsPreparing(old, old.spells[0]), true);
  assert.equal(preparedState(mage("", true), "Wizard").have, 3);
});

test("Quick Ritual: any prepared ritual once, without a slot", () => {
  const c = make([["Cleric", 5, "", { edition: "2024" }]], { feats: [{ id: "f", name: "Ritual Caster (2024)", picks: { ability: "wis", spells: ["Detect Magic"] } }], spells: [spell("Augury", { prepared: true }), spell("Bless", { prepared: true }), spell("Purify Food and Drink")] });
  assert.equal(labels(c, "Detect Magic")[0], "Free (Quick Ritual)");
  assert.equal(labels(c, "Augury")[0], "Free (Quick Ritual)");
  assert.doesNotMatch(labels(c, "Bless")[0], /^Free/, "not a ritual");
  assert.equal(options(c, "Purify Food and Drink"), null, "not prepared");
  cast(c, "Augury");
  assert.equal(used(c, "feat:quick_ritual"), 1);
  assert.doesNotMatch(labels(c, "Detect Magic")[0], /^Free/);
  assert.equal(labels(c, "Detect Magic").slice(-1)[0], "Ritual, 10 minutes longer");
});

test("Searing Arc Strike: each ki more is a level higher, up to half the monk level, and only when picked", () => {
  const c = make([["Monk", 10, "Way of the Sun Soul"]]);
  assert.deepEqual(labels(c, "Burning Hands"), ["2 ki, 10 left", "3 ki (2nd level), 10 left", "4 ki (3rd level), 10 left", "5 ki (4th level), 10 left"]);
  assert.equal(usualWay(options(c, "Burning Hands").ways).label, "2 ki");
  assert.equal(cast(c, "Burning Hands", "Monk:ki:4").log, "Cast for 4 ki. As a 3rd-level spell.");
  assert.equal(used(c, "Monk:ki"), 4);
  c.resourcesUsed["Monk:ki"] = 7;
  assert.equal(labels(c, "Burning Hands").length, 2, "3 ki left");
  c.resourcesUsed["Monk:ki"] = 9;
  assert.equal(options(c, "Burning Hands").problem, "It costs 2 ki, and you have 1 left.");
  assert.equal(labels(make([["Monk", 6, "Way of the Sun Soul"]]), "Burning Hands").length, 2, "3 ki at monk 6");
  assert.equal(labels(make([["Monk", 10, "Way of Shadow"]]), "Darkness").length, 1, "Shadow Arts has one price");
});

test("a spell cast with points or ki from Vitals takes your concentration too", () => {
  const c = make([["Sorcerer", 6, "Shadow Magic"]]);
  startConcentration(c, "Fog Cloud");
  const dark = sorceryActions(c, "Sorcerer:sorcery_points").find((a) => a.id === "darkness");
  assert.equal(concentrateOnCast(c, dark.spell), "Concentration on Fog Cloud");
  assert.equal(c.concentration.name, "Darkness");
  assert.equal(concentrateOnCast(c, "Darkness"), "", "the same one again ends nothing");
  const angry = make([["Sorcerer", 6, "Shadow Magic"], ["Barbarian", 1]]);
  angry.rage = { active: true };
  concentrateOnCast(angry, "Darkness");
  assert.equal(angry.concentration, undefined, "not in a rage");
  const mind = make([["Sorcerer", 9, "Aberrant Mind"]]);
  const psi = sorceryActions(mind, "Sorcerer:sorcery_points").filter((a) => a.sheet === "psionic");
  assert.ok(psi.length >= 8 && psi.every((a) => SPELL_DATA[catalogSpellName(a.spell)]), psi.map((a) => a.spell).join());
  concentrateOnCast(mind, "Arms of Hadar");
  assert.equal(mind.concentration, undefined, "Arms of Hadar needs none");
  [["Way of Shadow"], ["Warrior of Shadow", { edition: "2024" }]].forEach(([sub, ed]) => {
    const m = make([["Monk", 3, sub, ed]]), dark = kiActions(m).find((a) => a.name === "Darkness");
    assert.equal(dark.spell, "Darkness", sub);
    concentrateOnCast(m, dark.spell);
    assert.equal(m.concentration.name, "Darkness", sub);
  });
});

test("a spell with no name yet is held like any other", () => {
  const c = make([["Cleric", 5, "Life Domain"]], { spells: [{ name: "", level: 1, prepared: true, concentration: true }] });
  startConcentration(c, "Guidance");
  const o = { sp: c.spells[0] }, done = castSpell(c, o, usualWay(castOptions(c, o).ways));
  assert.equal(done.ended, "Concentration on Guidance");
  assert.equal(c.concentration.name, "Unnamed spell");
});

test("every elemental discipline that says it casts a spell names one from the catalog", () => {
  const set = optionSetDef("disciplines").options.filter((o) => /^Cast /.test(o.text));
  assert.ok(set.length >= 8, String(set.length));
  const c = make([["Monk", 17, "Way of the Four Elements", { options: { disciplines: set.map((o, i) => ({ id: "d" + i, name: o.name })) } }]]);
  assert.equal(kiActions(c).find((a) => /^disc-Clench/.test(a.id)).spell, "Hold Person");
  const named = new Set(kiActions(c).filter((a) => /^disc-/.test(a.id)).map((a) => a.spell));
  assert.ok(named.size >= 8, [...named].join());
  named.forEach((n) => assert.ok(SPELL_DATA[n], String(n)));
  set.forEach((o) => assert.ok(SPELL_DATA[(/^Cast (.+?)(?: on yourself)?:/.exec(o.text) || [])[1]], o.name + ": " + o.text.slice(0, 50)));
});

/* ---- The data ---- */
const features = () => Object.keys(CLASS_PROGRESSION).flatMap((cls) => {
  const prog = CLASS_PROGRESSION[cls], lists = [prog.features].concat(Object.values(prog.editions || {}).map((e) => e.features), (prog.variants || []).map((v) => v.features));
  (SUBCLASSES[cls] || []).forEach((s) => lists.push(s.features));
  return lists.filter(Boolean).flatMap((l) => Object.values(l).flat()).map((f) => [cls, f]);
});
const counters = (cls) => (CLASS_RESOURCES[cls] || []).concat(Object.values(SUBCLASS_RESOURCES[cls] || {}).flat());

test("every counter that casts names catalog spells, and every points cost a counter of its class", () => {
  Object.keys(CLASS_RESOURCES).concat(Object.keys(SUBCLASS_RESOURCES)).forEach((cls) => counters(cls).forEach((r) => {
    if(Array.isArray(r.casts)) r.casts.forEach((n) => assert.ok(SPELL_DATA[catalogSpellName(n)] || SPELL_DATA_2024[n], r.id + ": " + n));
  }));
  const paid = features().filter(([, f]) => f.spellCost);
  assert.ok(paid.length >= 8, String(paid.length));
  paid.forEach(([cls, f]) => assert.ok(counters(cls).some((r) => r.id === f.spellCost.resource) && (f.spellCost.amount > 0 || (f.spellCost.amount === "level" && f.spellCost.of)) && (f.spellCost.label || f.spellLabel || f.spellCost.resource === "sorcery_points"), cls + " " + f.name));
});

test("every feature that says it casts for free has a counter or a cost the button can use", () => {
  // The ones cast from their own card or row.
  const OWN = ["Shapechanger", "Mantle of Majesty", "Channel Divinity: Read Thoughts"];
  const missing = features().filter(([cls, f]) => f.spells && (f.spellKind === "free" || /free|\d/i.test(f.spellLabel || "")) && !f.spellCost && !OWN.includes(f.name))
    .filter(([cls, f]) => !(Array.isArray(f.spells) ? f.spells : Object.values(f.spells).flat()).some((n) => counters(cls).some((r) => Array.isArray(r.casts) && r.casts.includes(n))))
    .map(([cls, f]) => cls + ": " + f.name);
  assert.deepEqual(missing, []);
});

test("every once-a-day invocation has its counter", () => {
  INVOCATIONS.forEach((inv) => (inv.spells || []).filter((s) => s.kind === "free" || s.kind === "slot").forEach((s) => {
    const c = make([["Warlock", 20, "", Object.assign({ invocations: [{ id: "x", name: inv.name }] }, inv.edition && { edition: inv.edition })]]);
    assert.ok(characterResources(c).some((r) => (r.casts || []).includes(s.name)), inv.name);
  }));
});
