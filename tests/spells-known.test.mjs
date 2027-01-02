/* Spells a class learns on a level-up (js/core/spells-known.js): the
   spells-known tables, what the New spells step asks for (patron spells,
   Magical Secrets, third casters' schools, Mystic Arcanum, a wizard's
   spellbook, multiclassing), applying and undoing it, and the Spells
   tab's counts and Prepared switch. */
import { test } from "node:test";
import assert from "node:assert/strict";
import * as SK from "../js/core/spells-known.js";
import { KNOWN_CASTERS, SUBCLASS_CASTERS } from "../js/data/spells-known.js";
import { SPELL_DATA } from "../js/data/spells.js";
import { SUBCLASSES } from "../js/data/progression.js";
import { newCharacter, ensureShape } from "../js/core/character.js";
import { spellFromCatalog } from "../js/core/spell-edition.js";
import * as W from "../js/wizard/wizard-core.js";
import * as H from "../js/core/helpers.js";
import { state } from "../js/core/state.js";
import { withFakeDom } from "./fake-dom.mjs";
import { originListSpells } from "../js/core/spell-grants.js";
import { characterReminders } from "../js/core/reminders.js";

function makeChar(classes, spells = [], abilities = {}){
  const c = newCharacter("Test");
  c.classes = classes;
  Object.assign(c.abilities, { str: 10, dex: 14, con: 14, int: 10, wis: 12, cha: 16 }, abilities);
  c.spells = spells.map((s) => {
    const [name, by] = Array.isArray(s) ? s : [s];
    const sp = spellFromCatalog(name, SPELL_DATA[name]);
    if(by) sp.learnedBy = by;
    return sp;
  });
  return c;
}
/* The plan for levelling the character's class `name` by one. */
function planFor(c, name, extra = {}){
  const cl = c.classes.find((x) => x.name === name);
  const entry = { name, subclass: (cl && cl.subclass) || extra.subclass || "", level: cl ? cl.level + 1 : 1, spellChoices: cl && cl.spellChoices,
    edition: (cl && cl.edition) || extra.edition };
  return SK.learnPlan(c, entry, !cl);
}
const section = (plan, id) => plan.sections.find((s) => s.id === id);
const levelOf = (n) => SPELL_DATA[n].level;

test("spells-known tables match the class tables", () => {
  assert.equal(KNOWN_CASTERS.Warlock.spells[20], 15);
  assert.equal(KNOWN_CASTERS.Warlock.spells[5], 6);
  assert.equal(KNOWN_CASTERS.Bard.spells[10], 14);
  assert.equal(KNOWN_CASTERS.Sorcerer.cantrips[10], 6);
  assert.equal(KNOWN_CASTERS.Ranger.spells[1], 0);
  assert.equal(KNOWN_CASTERS.Ranger.spells[2], 2);
  assert.equal(KNOWN_CASTERS.Warlock.maxLevel(5), 3);
  assert.equal(KNOWN_CASTERS.Warlock.maxLevel(20), 5);
  assert.equal(KNOWN_CASTERS.Ranger.maxLevel(5), 2);
  assert.equal(KNOWN_CASTERS.Ranger.maxLevel(4), 1);
  assert.equal(SUBCLASS_CASTERS["Fighter:Eldritch Knight"].maxLevel(7), 2);
  assert.equal(SUBCLASS_CASTERS["Fighter:Eldritch Knight"].maxLevel(19), 4);
  assert.equal(SUBCLASS_CASTERS["Rogue:Arcane Trickster"].cantrips[3], 3);
  assert.equal(SK.casterDef("Fighter", "Champion"), null);
  assert.ok(SK.knowsSpells("Warlock") && !SK.knowsSpells("Cleric") && !SK.knowsSpells("Wizard"));
});

test("warlock 4 to 5: one new spell up to 3rd level, patron spells tagged, known ones left out", () => {
  const c = makeChar([{ name: "Warlock", subclass: "The Undead", level: 4 }],
    ["Eldritch Blast", "Chill Touch", "Mage Hand", "Armor of Agathys", "Hex", "Bane", "Misty Step", "Hellish Rebuke"]);
  const plan = planFor(c, "Warlock");
  const spells = section(plan, "spells");
  assert.equal(spells.count, 1);
  assert.equal(section(plan, "cantrips"), undefined, "a 5th-level warlock knows 3 cantrips already");
  assert.ok(spells.names.every((n) => levelOf(n) >= 1 && levelOf(n) <= 3));
  assert.ok(spells.names.includes("Speak with Dead") && spells.tags["Speak with Dead"].includes("Patron spell"));
  assert.ok(!spells.names.includes("Bane") && !spells.names.includes("Hex"), "spells already known aren't offered");
  assert.ok(!spells.names.includes("Fireball"), "not on the warlock or Undead list");
  assert.equal(plan.swap, undefined, "no swap: it's made on the Spells tab (2026-11-16)");
  assert.match(plan.summary, /5th-level warlock knows 6 spells and 3 cantrips/);
});

test("Tasha's Additional Spells join the lists only for a character using Tasha's optional features", () => {
  const bard = () => makeChar([{ name: "Bard", subclass: "College of Lore", level: 4 }],
    ["Vicious Mockery", "Light", "Charm Person", "Healing Word", "Sleep", "Faerie Fire", "Hold Person", "Shatter", "Invisibility"]);
  // Off: none of the 13 bard additions, and a note counting the ones this level could pick (1st to 3rd level).
  let c = bard();
  let plan = planFor(c, "Bard");
  let spells = section(plan, "spells");
  assert.ok(["Aid", "Slow", "Command", "Mass Healing Word", "Mirror Image"].every((n) => !spells.names.includes(n)));
  assert.equal(plan.tashaNote, "Tasha's Cauldron adds 7 more bard spells to choose from if your character uses Tasha's optional class features (Information tab).");
  // On: they're offered and tagged, and the note is gone.
  c = bard();
  c.tashaOptional = true;
  plan = planFor(c, "Bard");
  spells = section(plan, "spells");
  assert.ok(["Aid", "Slow", "Command", "Mass Healing Word", "Mirror Image", "Color Spray", "Enlarge/Reduce"].every((n) => spells.names.includes(n)));
  assert.deepEqual(spells.tags["Slow"], ["Tasha's optional"]);
  assert.equal(spells.tags["Fear"], undefined);
  assert.ok(!spells.names.includes("Phantasmal Killer"), "a 4th-level spell is out of reach at bard 5");
  assert.equal(plan.tashaNote, "");

  // A warlock's Mystic Arcanum: Tasha's adds a 9th-level choice (Gate and Weird) at 17.
  const lock = makeChar([{ name: "Warlock", subclass: "The Fiend", level: 16 }], ["Eldritch Blast"]);
  assert.ok(!section(planFor(lock, "Warlock"), "arcanum").names.includes("Weird"));
  assert.match(planFor(lock, "Warlock").tashaNote, /^Tasha's Cauldron adds \d+ more warlock spells/);
  lock.tashaOptional = true;
  const arcanum = section(planFor(lock, "Warlock"), "arcanum");
  assert.ok(arcanum.names.includes("Weird") && arcanum.names.includes("Gate") && arcanum.tags["Gate"].includes("Tasha's optional"));

  // A wizard's spellbook, and no note for a class Tasha's adds nothing to at these levels.
  const wiz = makeChar([{ name: "Wizard", subclass: "School of Evocation", level: 2 }], ["Fire Bolt", "Magic Missile"]);
  assert.match(planFor(wiz, "Wizard").tashaNote, /adds 2 more wizard spells/, "Augury and Enhance Ability at 2nd level");
  wiz.tashaOptional = true;
  const book = section(planFor(wiz, "Wizard"), "spellbook");
  assert.ok(book.names.includes("Augury") && book.tags["Augury"].includes("Tasha's optional") && !book.names.includes("Divination"));
  const wiz1 = makeChar([], []);
  assert.equal(SK.learnPlan(wiz1, { name: "Wizard", subclass: "", level: 1 }, true).tashaNote, "", "no 1st-level wizard additions");
});

test("spells added by hand past the table never use up a level's new spells", () => {
  const known = ["Armor of Agathys", "Bane", "False Life", "Blindness/Deafness", "Phantasmal Force", "Phantom Steed", "Speak with Dead"];
  // Warlock 5 knows 6 by the table and has 7: level 6 still brings its 1 new spell.
  const c = makeChar([{ name: "Warlock", subclass: "The Undead", level: 5 }], ["Eldritch Blast", "Blade Ward", "Mage Hand"].concat(known));
  const plan = planFor(c, "Warlock");
  assert.equal(section(plan, "spells").count, 1);
  assert.equal(plan.note, "");
  // Two over the table (5 at warlock 4): level 5 still brings its 1.
  const ahead = makeChar([{ name: "Warlock", subclass: "The Undead", level: 4 }], known);
  assert.equal(section(planFor(ahead, "Warlock"), "spells").count, 1);
  // An extra cantrip doesn't use up warlock 4's new cantrip either.
  const cantrips = makeChar([{ name: "Warlock", subclass: "The Undead", level: 3 }], ["Eldritch Blast", "Blade Ward", "Mage Hand", "Hex"]);
  assert.equal(section(planFor(cantrips, "Warlock"), "cantrips").count, 1);
  // A cleric (prepares, no spells known table) with an extra cantrip still gains its 4th-level one.
  const cleric = makeChar([{ name: "Cleric", subclass: "Knowledge Domain", level: 3 }], ["Guidance", "Light", "Thaumaturgy", "Sacred Flame"]);
  assert.equal(section(planFor(cleric, "Cleric"), "cantrips").count, 1);
});

test("a preparing class's level-up fills its new daily count: Spells to prepare", () => {
  const prep = (c, names) => names.forEach((n) => { const sp = spellFromCatalog(n, SPELL_DATA[n]); sp.prepared = true; sp.learnedBy = c.classes[0].name; c.spells.push(sp); });
  // A 2024 cleric 1 with its 4 prepared: cleric 2 prepares 5, so one more.
  const cleric = makeChar([{ name: "Cleric", subclass: "Knowledge Domain", level: 1, edition: "2024" }], [["Guidance", "Cleric"], ["Light", "Cleric"], ["Thaumaturgy", "Cleric"]]);
  prep(cleric, ["Bless", "Cure Wounds", "Guiding Bolt", "Healing Word"]);
  let plan = planFor(cleric, "Cleric");
  let s = section(plan, "prepare");
  assert.equal(s.count, 1);
  assert.equal(s.title, "Spells to prepare");
  assert.ok(s.names.every((n) => levelOf(n) === 1) && !s.names.includes("Bless"), "1st level only, prepared ones left out");
  assert.match(plan.summary, /2nd-level cleric prepares 5 spells a day and knows 3 cantrips\. You have 4 prepared now\./);
  // An unprepared spell on the sheet is offered first, and picking it prepares it in place (undo unprepares it).
  const extra = spellFromCatalog("Sanctuary", SPELL_DATA["Sanctuary"]);
  extra.prepared = false;
  cleric.spells.push(extra);
  plan = planFor(cleric, "Cleric");
  s = section(plan, "prepare");
  assert.equal(s.names[0], "Sanctuary");
  assert.deepEqual(s.tags["Sanctuary"], ["On your sheet"]);
  const rec = SK.applyLearn(cleric, "Cleric", plan, plan.sections, { prepare: ["Sanctuary"] });
  assert.deepEqual([rec.added, rec.prepared, rec.toPrepare], [[], ["Sanctuary"], ["Sanctuary"]]);
  assert.equal(cleric.spells.filter((x) => x.name === "Sanctuary").length, 1, "no second copy");
  assert.ok(cleric.spells.find((x) => x.name === "Sanctuary").prepared);
  SK.undoLearn(cleric, rec);
  assert.ok(!cleric.spells.find((x) => x.name === "Sanctuary").prepared);
  // A new pick is added prepared.
  const rec2 = SK.applyLearn(cleric, "Cleric", plan, plan.sections, { prepare: ["Command"] });
  assert.deepEqual(rec2.added, ["Command"]);
  assert.ok(cleric.spells.find((x) => x.name === "Command").prepared);

  // Already at the new count (a full sheet): nothing to pick.
  const full = makeChar([{ name: "Druid", subclass: "Circle of the Moon", level: 1, edition: "2024" }], [["Druidcraft", "Druid"], ["Guidance", "Druid"]]);
  prep(full, ["Entangle", "Faerie Fire", "Goodberry", "Thunderwave", "Healing Word"]);
  assert.equal(section(planFor(full, "Druid"), "prepare"), undefined, "5 prepared at druid 2's 5");
  // A 2014 paladin 1 prepares none; at 2 it prepares CHA +3 + 1 = 4, all asked for.
  const pal = makeChar([{ name: "Paladin", subclass: "", level: 1 }]);
  s = section(planFor(pal, "Paladin"), "prepare");
  assert.equal(s.count, 4);
  assert.ok(s.names.includes("Bless") && s.names.every((n) => levelOf(n) === 1));
  // A 2024 ranger (prepares) 1 to 2 with its 2: one more. A 2014 ranger learns instead.
  const ranger = makeChar([{ name: "Ranger", subclass: "", level: 1, edition: "2024" }]);
  prep(ranger, ["Ensnaring Strike", "Cure Wounds"]);
  assert.equal(SK.learnPlan(ranger, { name: "Ranger", subclass: "", level: 2, edition: "2024" }, false).sections.find((x) => x.id === "prepare").count, 1);
  assert.equal(section(planFor(makeChar([{ name: "Ranger", subclass: "", level: 1 }]), "Ranger"), "prepare"), undefined);
  // A 2024 artificer 2 with 2 prepared: 4 at artificer 3 (2, 3, 4 by the table), so two more.
  const art = makeChar([{ name: "Artificer", subclass: "", level: 2, edition: "2024" }], [["Mending", "Artificer"], ["Guidance", "Artificer"]]);
  prep(art,["Cure Wounds", "Faerie Fire"]);
  assert.equal(section(planFor(art, "Artificer"), "prepare").count, 2);
  // Multiclassing into a 2014 cleric: WIS +2 + 1 = 3; a 2024 one: its 4.
  const multi = makeChar([{ name: "Fighter", subclass: "Champion", level: 5 }], [], { wis: 14 });
  assert.equal(SK.learnPlan(multi, { name: "Cleric", subclass: "Life Domain", level: 1 }, true).sections.find((x) => x.id === "prepare").count, 3);
  assert.equal(SK.learnPlan(multi, { name: "Cleric", subclass: "Life Domain", level: 1, edition: "2024" }, true).sections.find((x) => x.id === "prepare").count, 4);
  // A wizard learns spellbook spells, never a "Spells to prepare" list.
  const wiz = makeChar([{ name: "Wizard", subclass: "", level: 1 }]);
  assert.equal(section(planFor(wiz, "Wizard"), "prepare"), undefined);
  assert.equal(planFor(wiz, "Wizard").prepareRoom, 2, "but its new spellbook spells fill the free places (INT 10: 0 + 2)");
});

test("a player behind the table catches up; two casting classes fall back to the level's gain", () => {
  const behind = makeChar([{ name: "Sorcerer", subclass: "Draconic Bloodline", level: 4 }], ["Fire Bolt", "Shield"]);
  assert.equal(section(planFor(behind, "Sorcerer"), "spells").count, 5, "6 at level 5, knows 1");
  assert.equal(section(planFor(behind, "Sorcerer"), "cantrips").count, 4, "5 at level 5, knows 1");
  const multi = makeChar([{ name: "Sorcerer", subclass: "Draconic Bloodline", level: 3 }, { name: "Warlock", subclass: "The Fiend", level: 2 }], ["Shield"]);
  assert.equal(section(planFor(multi, "Sorcerer"), "spells").count, 1, "untagged spells can't be split: just the gain");
  const tagged = makeChar([{ name: "Sorcerer", subclass: "Draconic Bloodline", level: 3 }, { name: "Warlock", subclass: "The Fiend", level: 2 }],
    [["Shield", "Sorcerer"], ["Hex", "Warlock"]]);
  assert.equal(section(planFor(tagged, "Sorcerer"), "spells").count, 5 - 1, "tagged: 5 at sorcerer 4, knows 1");
});

test("multiclassing into a caster learns its level-1 spells and cantrips", () => {
  const c = makeChar([{ name: "Fighter", subclass: "Champion", level: 5 }], []);
  const plan = planFor(c, "Sorcerer");
  assert.equal(section(plan, "cantrips").count, 4);
  assert.equal(section(plan, "spells").count, 2);
  assert.ok(section(plan, "spells").names.every((n) => levelOf(n) === 1));
  assert.equal(plan.swap, undefined);
  const wiz = planFor(c, "Wizard");
  assert.equal(section(wiz, "spellbook").count, 6);
  assert.equal(section(wiz, "cantrips").count, 3);
});

test("bard 10: Magical Secrets from any class; Lore 6: two more that don't count", () => {
  const c = makeChar([{ name: "Bard", subclass: "College of Valor", level: 9 }],
    ["Vicious Mockery", "Minor Illusion", "Mage Hand"].concat(["Healing Word", "Charm Person", "Faerie Fire", "Sleep", "Heat Metal", "Shatter", "Suggestion", "Hypnotic Pattern", "Fear", "Dimension Door", "Polymorph", "Greater Restoration"].map((n) => [n, "Bard"])));
  const plan = planFor(c, "Bard");
  assert.equal(section(plan, "secrets").count, 2);
  assert.equal(section(plan, "spells"), undefined, "the level's 2 new spells are the secrets");
  assert.equal(section(plan, "cantrips").count, 1);
  assert.ok(section(plan, "secrets").names.includes("Fireball"));
  assert.match(section(plan, "secrets").tags["Fireball"][0], /Sorcerer|Wizard/);
  const lore = makeChar([{ name: "Bard", subclass: "College of Lore", level: 5 }], []);
  const lp = planFor(lore, "Bard");
  assert.equal(section(lp, "loreSecrets").count, 2);
  assert.equal(section(lp, "loreSecrets").kind, "bonus");
});

test("third casters: Eldritch Knight's schools and any-school pick, Arcane Trickster's Mage Hand", () => {
  const ek = makeChar([{ name: "Fighter", subclass: "", level: 2 }], []);
  const plan = planFor(ek, "Fighter", { subclass: "Eldritch Knight" });
  assert.equal(section(plan, "cantrips").count, 2);
  assert.equal(section(plan, "spells").count, 2);
  assert.ok(section(plan, "spells").names.every((n) => ["Abjuration", "Evocation"].includes(SPELL_DATA[n].school)));
  assert.equal(section(plan, "anySchool").count, 1);
  assert.ok(section(plan, "anySchool").names.includes("Find Familiar"));
  const at = makeChar([{ name: "Rogue", subclass: "", level: 2 }], []);
  const atPlan = planFor(at, "Rogue", { subclass: "Arcane Trickster" });
  assert.deepEqual(atPlan.auto, ["Mage Hand"]);
  assert.equal(section(atPlan, "cantrips").count, 2);
  // EK 7 -> 8: the new spell may be any school.
  const ek7 = makeChar([{ name: "Fighter", subclass: "Eldritch Knight", level: 7 }],
    [["Fire Bolt", "Fighter"], ["Shocking Grasp", "Fighter"], ["Shield", "Fighter"], ["Magic Missile", "Fighter"], ["Thunderwave", "Fighter"], ["Find Familiar", "Fighter"], ["Scorching Ray", "Fighter"]]);
  const p8 = planFor(ek7, "Fighter");
  assert.equal(section(p8, "anySchool").count, 1);
  assert.equal(section(p8, "spells"), undefined);
});

test("warlock 11: Mystic Arcanum offers 6th-level warlock spells", () => {
  const c = makeChar([{ name: "Warlock", subclass: "The Fiend", level: 10 }], []);
  const arc = section(planFor(c, "Warlock"), "arcanum");
  assert.equal(arc.count, 1);
  assert.equal(arc.kind, "arcanum");
  assert.ok(arc.names.length && arc.names.every((n) => levelOf(n) === 6));
});

test("apply and undo: picks added with their class; an older swap put back where it was", () => {
  const c = makeChar([{ name: "Warlock", subclass: "The Undead", level: 4 }],
    ["Eldritch Blast", "Chill Touch", "Mage Hand", "Armor of Agathys", "Hex", "Bane", "Misty Step", "Hellish Rebuke"]);
  const before = c.spells.map((s) => s.name);
  const plan = planFor(c, "Warlock");
  const sections = plan.sections;
  const picks = { spells: ["Speak with Dead"] };
  assert.equal(SK.learnProblem(sections, {}), "Pick 1 more for New warlock spells.");
  assert.equal(SK.learnProblem(sections, picks), null);
  const rec = SK.applyLearn(c, "Warlock", plan, sections, picks);
  const names = c.spells.map((s) => s.name);
  assert.ok(names.includes("Speak with Dead") && names.includes("Hex"));
  assert.equal(c.spells.find((s) => s.name === "Speak with Dead").learnedBy, "Warlock");
  assert.equal(c.spells.find((s) => s.name === "Speak with Dead").prepared, true);
  SK.undoLearn(c, rec);
  assert.deepEqual(c.spells.map((s) => s.name), before);
  // A level-up before 2026-11-16 that swapped Hex out puts it back in its place.
  const hex = c.spells.splice(4, 1)[0];
  SK.undoLearn(c, { className: "Warlock", added: [], prepared: [], swappedOut: { spell: hex, index: 4 } });
  assert.deepEqual(c.spells.map((s) => s.name), before);
});

test("Spells tab: counts per class, Prepared only for preparing classes", () => {
  const lock = makeChar([{ name: "Warlock", subclass: "The Fiend", level: 5 }], ["Eldritch Blast", "Hex", "Armor of Agathys"]);
  assert.deepEqual(SK.spellCounts(lock), [{ className: "Warlock", spells: { have: 2, max: 6 }, cantrips: { have: 1, max: 3 }, prepared: null }]);
  assert.equal(SK.spellNeedsPreparing(lock, lock.spells[1]), false, "warlock spells are always ready");
  const cleric = makeChar([{ name: "Cleric", subclass: "Life Domain", level: 5, edition: "2024" }], ["Sacred Flame", "Guiding Bolt", "Hold Person"], { wis: 16 });
  cleric.spells[1].prepared = true;
  assert.equal(SK.preparedMax(cleric, cleric.classes[0]), 9, "2024: a 5th-level cleric prepares 9, whatever its WIS");
  assert.deepEqual(SK.spellCounts(cleric)[0].prepared, { have: 1, max: 9 });
  assert.equal(SK.spellNeedsPreparing(cleric, cleric.spells[1]), true);
  assert.equal(SK.spellNeedsPreparing(cleric, cleric.spells[0]), false, "cantrips are always ready");
  const pal = makeChar([{ name: "Paladin", subclass: "", level: 1 }], [], { cha: 16 });
  assert.equal(SK.preparedMax(pal, pal.classes[0]), 0, "paladins cast from level 2");
  pal.classes[0].level = 5;
  assert.equal(SK.preparedMax(pal, pal.classes[0]), 5, "2014: CHA +3 + half of 5");
  pal.classes[0].edition = "2024";
  assert.equal(SK.preparedMax(pal, pal.classes[0]), 6, "2024 half-caster table");
  const wiz = makeChar([{ name: "Wizard", subclass: "", level: 16, edition: "2024" }], [], { int: 8 });
  assert.equal(SK.preparedMax(wiz, wiz.classes[0]), 21, "the wizard's own table, not the cleric's");
  // A warlock/wizard: a warlock-learned spell has no switch, a wizard one does.
  const mixed = makeChar([{ name: "Warlock", subclass: "The Fiend", level: 2 }, { name: "Wizard", subclass: "", level: 1 }], [["Hex", "Warlock"], ["Sleep", "Wizard"]]);
  assert.equal(SK.spellNeedsPreparing(mixed, mixed.spells[0]), false);
  assert.equal(SK.spellNeedsPreparing(mixed, mixed.spells[1]), true);
});

test("prepared limit (2024 table): a cleric 1 prepares 4, even with WIS 8; unticking is always fine", () => {
  const c = makeChar([{ name: "Cleric", subclass: "Life Domain", level: 1, edition: "2024" }],
    ["Sacred Flame", "Bane", "Command", "Guiding Bolt", "Healing Word", "Sanctuary"], { wis: 8 });
  assert.equal(SK.preparingClassFor(c, c.spells[1]), "Cleric");
  assert.equal(SK.preparingClassFor(c, c.spells[0]), "", "cantrips need no preparing");
  assert.deepEqual(SK.preparedState(c, "Cleric"), { have: 0, max: 4 });
  [1, 2, 3, 4].forEach((i) => { c.spells[i].prepared = true; });
  assert.equal(SK.prepareProblem(c, c.spells[5]), "The rules let you prepare 4 cleric spells a day, and you already have 4.");
  assert.equal(SK.prepareProblem(c, c.spells[1]), null, "unticking a prepared one");
  c.spells[2].prepared = false;
  assert.equal(SK.prepareProblem(c, c.spells[5]), null);
  // A warlock's spells have no limit to hit.
  const lock = makeChar([{ name: "Warlock", subclass: "The Fiend", level: 1 }], ["Hex"]);
  assert.equal(SK.prepareProblem(lock, lock.spells[0]), null);
  assert.equal(SK.preparedState(lock, "Warlock"), null);
});

test("use all my spells: nothing needs preparing, and the ticks come back when it's off", () => {
  const c = makeChar([{ name: "Cleric", subclass: "Life Domain", level: 5 }], ["Bane", "Command", "Guiding Bolt", "Sanctuary"]);
  c.spells[0].prepared = true;
  const before = JSON.stringify(c.spells);
  assert.ok(SK.hasPreparingClass(c) && !SK.usesAllSpells(c) && SK.spellNeedsPreparing(c, c.spells[1]));
  SK.setUseAllSpells(c, true);
  assert.deepEqual([c.useAllSpells, c.dmApproved], [true, { prepare: true }], "the DM's approval covers the limit too");
  assert.ok(c.spells.every((sp) => !SK.spellNeedsPreparing(c, sp) && SK.preparingClassFor(c, sp) === "" && SK.prepareProblem(c, sp) === null));
  assert.deepEqual([SK.classPrepares(c, "Cleric"), SK.preparedState(c, "Cleric"), SK.spellCounts(c)[0].prepared], [false, null, null]);
  assert.ok(SK.hasPreparingClass(c), "the switch stays on offer");
  H.longRest(c);
  const back = JSON.parse(JSON.stringify(c)); ensureShape(back);
  assert.equal(SK.usesAllSpells(back), true, "kept through a rest, a save and a load");
  SK.setUseAllSpells(c, false);
  assert.ok(!("useAllSpells" in c) && SK.spellNeedsPreparing(c, c.spells[1]));
  assert.equal(JSON.stringify(c.spells), before);
  // Offered to classes that prepare: not a bard, a 2014 ranger or a paladin 1.
  const has = (name, level, edition) => SK.hasPreparingClass(makeChar([{ name, subclass: "", level, edition }]));
  assert.deepEqual([has("Bard", 5), has("Warlock", 5), has("Ranger", 5), has("Paladin", 1), has("Fighter", 5)], [false, false, false, false, false]);
  assert.deepEqual([has("Wizard", 1), has("Druid", 1), has("Paladin", 2), has("Artificer", 1), has("Ranger", 1, "2024")], [true, true, true, true, true]);
});

test("use all my spells: the 2024 wizard isn't reminded to swap a prepared spell", () => {
  const c = newCharacter("Wizard");
  c.classes = [{ name: "Wizard", level: 5, edition: "2024" }];
  const reminded = () => characterReminders(c).some((r) => r.name === "Memorize Spell");
  assert.equal(reminded(), true);
  SK.setUseAllSpells(c, true);
  assert.equal(reminded(), false);
});

test("use all my spells: a level-up adds new spells, and never asks to prepare one on the sheet", () => {
  const c = makeChar([{ name: "Cleric", subclass: "Life Domain", level: 4 }],
    ["Bane", "Command", "Guiding Bolt", "Sanctuary", "Healing Word", "Silence", "Aid", "Augury"], { wis: 14 });
  c.spells.slice(0, 6).forEach((sp) => { sp.prepared = true; });
  const off = section(planFor(c, "Cleric"), "prepare");
  assert.deepEqual([off.title, off.count, off.names.includes("Aid"), off.tags.Aid[0]], ["Spells to prepare", 1, true, "On your sheet"]);
  SK.setUseAllSpells(c, true);
  const plan = planFor(c, "Cleric"), on = section(plan, "prepare");
  assert.deepEqual([on.title, on.count], ["Spells to add", 1], "as many as the class's count grows by, though 8 are on the sheet");
  assert.equal(on.help, "Pick 1 cleric spell to add, up to 3rd level. You use all your spells, so it's ready to cast.");
  assert.ok(!on.names.some((n) => c.spells.some((sp) => sp.name === n)) && on.names.includes("Spirit Guardians"));
  assert.ok(!/prepare/.test(plan.summary), plan.summary);
  const was = JSON.stringify(c.spells), rec = SK.applyLearn(c, "Cleric", plan, plan.sections, { prepare: ["Spirit Guardians"] });
  assert.deepEqual([rec.added, rec.toPrepare], [["Spirit Guardians"], []], "the popup says it was learned");
  SK.undoLearn(c, rec);
  assert.equal(JSON.stringify(c.spells), was);
  // A wizard's new spellbook spells are the same, switch or not.
  const w = makeChar([{ name: "Wizard", subclass: "", level: 4 }], ["Shield"], { int: 16 });
  const ids = () => planFor(w, "Wizard").sections.map((s) => s.id + s.count);
  const plain = ids(); SK.setUseAllSpells(w, true);
  assert.deepEqual(ids(), plain);
});

test("prepared past the limit: the DM approves once and it's remembered, never a spell of too high a level", () => {
  const c = makeChar([{ name: "Cleric", subclass: "Life Domain", level: 1, edition: "2024" }],
    ["Bane", "Command", "Guiding Bolt", "Healing Word", "Sanctuary", "Shield of Faith", "Lesser Restoration"]);
  const [bane, , , , sanctuary, shield, lesser] = c.spells;
  c.spells.slice(0, 4).forEach((sp) => { sp.prepared = true; });
  assert.deepEqual([bane, sanctuary, lesser].map((sp) => SK.prepareNeedsDm(c, sp)), [false, true, false], "prepared, over the limit, too high a level");
  SK.prepareWithDm(c, sanctuary);
  assert.deepEqual([sanctuary.prepared, c.dmApproved], [true, { prepare: true }]);
  assert.deepEqual(SK.preparedState(c, "Cleric"), { have: 5, max: 4, approved: true });
  assert.deepEqual(SK.spellCounts(c)[0].prepared, { have: 5, max: 4, approved: true }, "the Spells tab's count too");
  // Kept through a save and a load, and not asked again.
  const back = JSON.parse(JSON.stringify(c));
  assert.deepEqual([SK.prepareNeedsDm(back, back.spells[5]), SK.prepareProblem(back, back.spells[5])], [false, null], "a sixth isn't asked about");
  shield.prepared = true;
  assert.deepEqual(SK.preparedState(c, "Cleric"), { have: 6, max: 4, approved: true });
  assert.match(SK.prepareProblem(c, lesser), /clerics prepare those from cleric level 3/, "still too high a level");
  bane.prepared = sanctuary.prepared = shield.prepared = false;
  assert.deepEqual(SK.preparedState(c, "Cleric"), { have: 3, max: 4 }, "under the limit it's an ordinary count");
  // Asked once for the character, whichever of its classes it was for.
  const two = makeChar([{ name: "Cleric", subclass: "", level: 1, edition: "2024" }, { name: "Druid", subclass: "", level: 1, edition: "2024" }], []);
  ["Entangle", "Goodberry", "Longstrider", "Jump"].forEach((n) => two.spells.push(Object.assign(spellFromCatalog(n, SPELL_DATA[n]), { prepared: true, learnedBy: "Druid" })));
  const fog = Object.assign(spellFromCatalog("Fog Cloud", SPELL_DATA["Fog Cloud"]), { learnedBy: "Druid" });
  two.spells.push(fog);
  assert.equal(SK.prepareNeedsDm(two, fog), true);
  two.dmApproved = { prepare: true };
  assert.equal(SK.prepareProblem(two, fog), null);
  // Attunement is its own question.
  assert.equal(SK.prepareNeedsDm({ ...two, dmApproved: { attune: true } }, fog), true);
});

test("prepared limit (2014 rules): ability modifier + level, by the class's edition", () => {
  // A 2014 paladin prepares CHA modifier + half its level (rounded down), at least one.
  const pal = makeChar([{ name: "Paladin", subclass: "Oath of the Watchers", level: 5 }], [], { cha: 20 });
  assert.equal(SK.preparedMax(pal, pal.classes[0]), 7, "CHA +5 + 2");
  pal.abilities.cha = 18;
  assert.equal(SK.preparedMax(pal, pal.classes[0]), 6, "CHA +4 + 2");
  pal.abilities.cha = 8;
  pal.classes[0].level = 2;
  assert.equal(SK.preparedMax(pal, pal.classes[0]), 1, "CHA -1 + 1 is 0: at least one");
  // A Tasha's artificer: INT modifier + half its level, rounded down.
  const art = makeChar([{ name: "Artificer", subclass: "", level: 3 }], [], { int: 16 });
  assert.equal(SK.preparedMax(art, art.classes[0]), 4, "INT +3 + 1");
  // The scores in effect count: a Headband of Intellect sets INT 19 while attuned.
  const wiz = makeChar([{ name: "Wizard", subclass: "", level: 5 }], [], { int: 10 });
  assert.equal(SK.preparedMax(wiz, wiz.classes[0]), 5);
  wiz.inventory.push({ name: "Headband of Intellect", magicItem: "Headband of Intellect", attuned: true });
  assert.equal(SK.preparedMax(wiz, wiz.classes[0]), 9, "INT 19: +4 + 5");
  wiz.inventory[wiz.inventory.length - 1].attuned = false;
  assert.equal(SK.preparedMax(wiz, wiz.classes[0]), 5, "not attuned: INT 10 again");
  // A multiclass counts each class by its own level and ability.
  const multi = makeChar([{ name: "Paladin", subclass: "", level: 5 }, { name: "Cleric", subclass: "Life Domain", level: 3 }], [], { cha: 20, wis: 14 });
  assert.deepEqual(multi.classes.map((cl) => SK.preparedMax(multi, cl)), [7, 5]);
  // The 2024 character rules don't change a 2014 class's count, and a 2024 class keeps its table.
  multi.rules2024 = true;
  assert.deepEqual(multi.classes.map((cl) => SK.preparedMax(multi, cl)), [7, 5]);
  multi.classes[1].edition = "2024";
  assert.deepEqual(multi.classes.map((cl) => SK.preparedMax(multi, cl)), [7, 6]);
  // A level-up asks for the new count: paladin 3 to 4 with CHA 20 and 6 prepared, one more
  // (4 to 5 adds none: half of 5 is still 2).
  const lvl = makeChar([{ name: "Paladin", subclass: "Oath of the Watchers", level: 3 }], [], { cha: 20 });
  ["Bless", "Command", "Heroism", "Shield of Faith", "Wrathful Smite", "Compelled Duel"].forEach((n) => {
    const sp = spellFromCatalog(n, SPELL_DATA[n]); sp.prepared = true; sp.learnedBy = "Paladin"; lvl.spells.push(sp);
  });
  assert.deepEqual(SK.preparedState(lvl, "Paladin"), { have: 6, max: 6 });
  assert.equal(section(planFor(lvl, "Paladin"), "prepare").count, 1);
  lvl.classes[0].level = 4;
  assert.equal(section(planFor(lvl, "Paladin"), "prepare").count, 1, "still one free place at 4, none gained at 5");
  // A score that drops leaves the spells prepared: over the limit, the player unticks one.
  const cleric = makeChar([{ name: "Cleric", subclass: "Life Domain", level: 2 }], ["Bane", "Command", "Guiding Bolt", "Healing Word", "Sanctuary"], { wis: 16 });
  cleric.spells.forEach((sp) => { sp.learnedBy = "Cleric"; sp.prepared = true; });
  cleric.abilities.wis = 14;
  assert.deepEqual(SK.preparedState(cleric, "Cleric"), { have: 5, max: 4 });
  assert.equal(SK.prepareProblem(cleric, cleric.spells[0]), null, "unticking is fine");
});

test("loading drops the wizard's copies of domain spells, keeps edited ones and other spells", () => {
  const c = makeChar([{ name: "Cleric", subclass: "Life Domain", level: 1 }], ["Guidance", "Bless", "Cure Wounds", "Bane"]);
  const note = "Domain spell: always prepared, doesn't count against your prepared spells.";
  c.spells[1].notes = note;
  c.spells[2].notes = note + " I use this a lot.";
  c.spells[3].notes = note;   // Bane isn't a Life Domain spell, so it stays
  delete c.grantedSpellsChecked;
  ensureShape(c);
  assert.deepEqual(c.spells.map((s) => s.name), ["Guidance", "Cure Wounds", "Bane"]);
  assert.equal(c.grantedSpellsChecked, true);
  const light = makeChar([{ name: "Cleric", subclass: "Light Domain", level: 1 }], ["Light"]);
  light.spells[0].notes = "Bonus cantrip from your Light Domain.";
  delete light.grantedSpellsChecked;
  ensureShape(light);
  assert.equal(light.spells.length, 0, "Light Domain's bonus Light cantrip copy goes too");
});

test("creation wizard: a Life cleric's domain spells stay out of the spell list; picks carry their class", (t) => {
  let c;
  withFakeDom(t, () => {
    W.openWizard();
    Object.assign(W.wizardState, { name: "Wiz Cleric", classId: "Cleric", race: "Human", background: "Acolyte", alignment: "Neutral",
      abilityMethod: "pointbuy", abilities: { str: 10, dex: 12, con: 14, int: 8, wis: 15, cha: 10 }, skillChoices: ["Insight", "Medicine"],
      bgSkillChoices: [], languageChoices: [], equipment: {}, classChoices: { subclass: "Life Domain" },
      spellChoices: { cantrips: ["Guidance", "Sacred Flame", "Thaumaturgy"], spells: ["Bane", "Command"] } });
    W.finishWizard();
    c = state.characters[state.characters.length - 1];
  });
  const names = c.spells.map((s) => s.name);
  assert.ok(!names.includes("Bless") && !names.includes("Cure Wounds"), names.join(", "));
  assert.ok(c.spells.every((s) => s.learnedBy === "Cleric"));
  assert.ok(H.featureSpells(c).some((fs) => fs.name === "Bless" && fs.kind === "prepared"), "still shown as a feature spell");
});

test("preparing: a domain spell on the list is always prepared; spells above the class's slots wait", () => {
  const c = makeChar([{ name: "Cleric", subclass: "Life Domain", level: 1 }], ["Cure Wounds", "Detect Evil and Good", "Lesser Restoration", "Hold Person"], { wis: 10 });
  assert.ok(SK.alwaysPrepared(c, c.spells[0]), "Cure Wounds is a Life Domain spell");
  assert.equal(SK.spellNeedsPreparing(c, c.spells[0]), false, "so it has no Prepared switch");
  assert.equal(SK.preparingClassFor(c, c.spells[0]), "");
  assert.equal(SK.prepareLevelProblem(c, c.spells[1]), null);
  assert.equal(SK.prepareLevelProblem(c, c.spells[2]), "Lesser Restoration is a 2nd-level spell: clerics prepare those from cleric level 3.");
  assert.match(SK.prepareProblem(c, c.spells[3]), /Hold Person is a 2nd-level spell/);
  c.classes[0].level = 3;
  assert.equal(SK.prepareLevelProblem(c, c.spells[3]), null, "a 3rd-level cleric prepares 2nd-level spells");
  assert.ok(SK.alwaysPrepared(c, c.spells[2]), "Lesser Restoration joins the domain list at cleric 3");
  const pal = makeChar([{ name: "Paladin", subclass: "", level: 4 }], ["Find Steed"]);
  assert.match(SK.prepareLevelProblem(pal, pal.spells[0]), /from paladin level 5/);
});

/* ================================================================
   No spell twice: what a level-up grants isn't offered as a pick
   ================================================================ */
const offeredAt = (cls, subclass, level, have = []) => {
  const c = makeChar(level > 1 ? [{ name: cls, subclass, level: level - 1 }] : [], have);
  const plan = SK.learnPlan(c, { name: cls, subclass, level }, level === 1);
  return { plan, names: plan.sections.flatMap((s) => s.names) };
};

test("the New spells step leaves out spells the same level-up grants", () => {
  // The new level's subclass spells.
  let r = offeredAt("Sorcerer", "Aberrant Mind", 3);
  assert.ok(!r.names.includes("Detect Thoughts") && r.names.includes("Hold Person"));
  assert.deepEqual(r.plan.granted, [{ name: "Detect Thoughts", source: "Aberrant Mind" }]);
  // A new class's level-1 grants (multiclassing into a Light cleric, a new Aberrant Mind).
  assert.ok(!offeredAt("Cleric", "Light Domain", 1).names.includes("Light"));
  assert.ok(!offeredAt("Sorcerer", "Aberrant Mind", 1).names.includes("Mind Sliver"));
  r = offeredAt("Sorcerer", "Lunar Sorcery", 1);
  assert.ok(!["Shield", "Ray of Sickness", "Color Spray"].some((n) => r.names.includes(n)), "a pick chosen in the dialog would add more; the fixed ones are out");
  // A wizard school's spellbook spell.
  assert.ok(!offeredAt("Wizard", "School of Necromancy", 6).names.includes("Animate Dead"));
  // Nothing coming: nothing to say, and the list is whole.
  r = offeredAt("Sorcerer", "Draconic Bloodline", 3);
  assert.deepEqual(r.plan.granted, []);
  assert.ok(r.names.includes("Detect Thoughts"));
});

test("a free cantrip isn't also in the pick list, and still counts", () => {
  const r = offeredAt("Rogue", "Arcane Trickster", 3);
  assert.deepEqual(r.plan.auto, ["Mage Hand"]);
  const cantrips = r.plan.sections.find((s) => s.id === "cantrips");
  assert.ok(!cantrips.names.includes("Mage Hand"));
  assert.equal(cantrips.count, 2, "three cantrips at level 3, Mage Hand being one");
});

test("no class and level offers a spell that level grants", () => {
  for(const [cls, subs] of Object.entries(SUBCLASSES)){
    for(const sub of [""].concat(subs.map((s) => typeof s === "string" ? s : s.name))){
      for(let lv = 1; lv <= 20; lv++){
        const c = makeChar(lv > 1 ? [{ name: cls, subclass: sub, level: lv - 1 }] : []);
        const entry = { name: cls, subclass: sub, level: lv };
        const plan = SK.learnPlan(c, entry, lv === 1);
        const granted = H.featureSpells({ ...c, classes: [entry] }).filter((f) => f.kind !== "expanded").map((f) => f.name);
        const offered = plan.sections.flatMap((s) => s.names);
        assert.deepEqual(granted.filter((n) => offered.includes(n)), [], cls + " / " + sub + " reaching level " + lv);
      }
    }
  }
});

test("spellHeldBy: on the sheet, from a feature, or neither", () => {
  const c = makeChar([{ name: "Cleric", subclass: "Life Domain", level: 1 }], ["Guidance"]);
  c.feats = [{ name: "Fey Touched", picks: { ability: "wis", spells: ["Hex"] } }];
  assert.equal(H.spellHeldBy(c, "Guidance"), "known");
  assert.equal(H.spellHeldBy(c, "Bless"), "from Life Domain");
  assert.equal(H.spellHeldBy(c, "Hex"), "from Fey Touched");
  assert.equal(H.spellHeldBy(c, "Misty Step"), "from Fey Touched");
  assert.equal(H.spellHeldBy(c, "Fireball"), "");
  assert.equal(H.spellHeldBy(c, ""), "");
});

/* ================================================================
   A spell learned earlier that a feature later gives for free
   ================================================================ */
test("a learned spell a feature now grants stops counting, and the level-up gives the pick back", () => {
  // An Aberrant Mind sorcerer 4 who learned Sending as a class spell.
  const c = makeChar([{ name: "Sorcerer", subclass: "Aberrant Mind", level: 4 }],
    [["Magic Missile", "Sorcerer"], ["Shield", "Sorcerer"], ["Sleep", "Sorcerer"], ["Hold Person", "Sorcerer"], ["Sending", "Sorcerer"]]);
  assert.equal(SK.classKnownSpells(c, "Sorcerer").spells.length, 5);
  // Level 5 grants Hunger of Hadar and Sending: the learned Sending is freed.
  const entry = { name: "Sorcerer", subclass: "Aberrant Mind", level: 5 };
  const plan = SK.learnPlan(c, entry, false);
  assert.deepEqual(plan.freed, ["Sending"]);
  assert.equal(plan.sections.find((s) => s.id === "spells").count, 2, "level 5's new spell, and one in Sending's place");
  // After the level, the sheet copy stays (one card) but isn't counted.
  c.classes[0].level = 5;
  assert.deepEqual(SK.classKnownSpells(c, "Sorcerer").spells.map((sp) => sp.name), ["Magic Missile", "Shield", "Sleep", "Hold Person"]);
  assert.deepEqual(SK.spellCounts(c)[0].spells, { have: 4, max: 6 });
  // Nothing freed on an ordinary level.
  assert.deepEqual(SK.learnPlan(makeChar([{ name: "Sorcerer", subclass: "Draconic Bloodline", level: 4 }], [["Sending", "Sorcerer"]]),
    { name: "Sorcerer", subclass: "Draconic Bloodline", level: 5 }, false).freed, []);
});

test("freed copies: a wizard's Minor Illusion, a feat's spell; not the limited grants", () => {
  // School of Illusion at wizard 2: "if you already know it, learn a different cantrip".
  const wiz = makeChar([{ name: "Wizard", subclass: "", level: 1 }], [["Minor Illusion", "Wizard"], ["Fire Bolt", "Wizard"], ["Light", "Wizard"]]);
  const plan = SK.learnPlan(wiz, { name: "Wizard", subclass: "School of Illusion", level: 2 }, false);
  assert.deepEqual(plan.freed, ["Minor Illusion"]);
  assert.equal(plan.sections.find((s) => s.id === "cantrips").count, 1);
  // Fey Touched's Hex on a warlock who knows Hex: the class copy stops counting.
  const lock = makeChar([{ name: "Warlock", subclass: "The Fiend", level: 4 }], [["Hex", "Warlock"], ["Hellish Rebuke", "Warlock"]]);
  assert.equal(SK.classKnownSpells(lock, "Warlock").spells.length, 2);
  lock.feats = [{ name: "Fey Touched", picks: { ability: "cha", spells: ["Hex"] } }];
  assert.deepEqual(SK.classKnownSpells(lock, "Warlock").spells.map((sp) => sp.name), ["Hellish Rebuke"]);
  // An Arcane Trickster's Mage Hand is part of its cantrip count.
  const at = makeChar([{ name: "Rogue", subclass: "Arcane Trickster", level: 3 }], [["Mage Hand", "Rogue"], ["Minor Illusion", "Rogue"], ["Prestidigitation", "Rogue"]]);
  assert.equal(SK.classKnownSpells(at, "Rogue").cantrips.length, 3);
  // Limited grants don't free the class copy: a wizard school's spellbook spell
  // (still prepared), an invocation's once-a-day spell.
  const necro = makeChar([{ name: "Wizard", subclass: "School of Necromancy", level: 6 }], [["Animate Dead", "Wizard"]]);
  necro.spells[0].prepared = true;
  assert.equal(SK.classKnownSpells(necro, "Wizard").spells.length, 1);
  assert.equal(SK.preparedState(necro, "Wizard").have, 1, "it still takes one of the day's prepared spells");
  const bane = makeChar([{ name: "Warlock", subclass: "The Undead", level: 4, invocations: [{ name: "Thief of Five Fates" }] }], [["Bane", "Warlock"]]);
  assert.equal(SK.classKnownSpells(bane, "Warlock").spells.length, 1);
});

/* Spells of the Mark and Guild Spells (checked against dnd5e.wikidot.com
   2026-10-20): for a character with Spellcasting or Pact Magic, they join
   the list of every spellcasting class it has. */
test("a dragonmark's and a guild background's spells join a caster's list", () => {
  assert.deepEqual(originListSpells("Halfling (Mark of Healing)", "").slice(0, 2), [{ name: "Cure Wounds", tag: "Mark spell" }, { name: "Healing Word", tag: "Mark spell" }]);
  assert.equal(originListSpells("Human", "Dimir Operative")[0].name, "Encode Thoughts", "the Dimir cantrip");
  assert.equal(originListSpells("Human", "Soldier").length, 0);
  const c = makeChar([{ name: "Sorcerer", subclass: "Wild Magic", level: 2 }], ["Fire Bolt", "Mage Hand", "Light", "Prestidigitation", "Magic Missile", "Shield", "Sleep"]);
  c.race = "Halfling (Mark of Healing)";
  const spells = section(planFor(c, "Sorcerer"), "spells");
  assert.ok(spells.names.includes("Cure Wounds") && spells.tags["Cure Wounds"].includes("Mark spell"), "Cure Wounds for a sorcerer, as a Mark spell");
  c.race = "Human";
  assert.ok(!section(planFor(c, "Sorcerer"), "spells").names.includes("Cure Wounds"), "not for a plain human");
  // A Dimir fighter taking up sorcery: Encode Thoughts among the cantrips.
  const spy = makeChar([{ name: "Fighter", subclass: "", level: 1 }]);
  spy.background = "Dimir Operative";
  const cantrips = section(planFor(spy, "Sorcerer"), "cantrips");
  assert.ok(cantrips.names.includes("Encode Thoughts") && cantrips.tags["Encode Thoughts"].includes("Guild spell"), "Encode Thoughts, a Guild spell");
  spy.background = "Soldier";
  assert.ok(!section(planFor(spy, "Sorcerer"), "cantrips").names.includes("Encode Thoughts"));
});

test("Wildemount's dunamancy spells: a list of their own, opened by the Chronurgy and Graviturgy subclasses", async () => {
  const { spellDataForClass } = await import("../js/data/spells.js");
  const book = ["Sapping Sting", "Gift of Alacrity", "Magnify Gravity", "Fortune's Favor", "Immovable Object", "Wristpocket", "Pulse Wave", "Gravity Sinkhole",
    "Temporal Shunt", "Gravity Fissure", "Tether Essence", "Dark Star", "Reality Break", "Ravenous Void", "Time Ravage"];
  // The book's Dunamancy Spell List has these 15, none on the plain wizard list.
  assert.deepEqual(Object.keys(spellDataForClass("Dunamancy")).sort(), book.slice().sort());
  for(const n of book){
    assert.deepEqual(SPELL_DATA[n].classes, ["Dunamancy"], n);
    assert.equal(SPELL_DATA[n].source, "EGW", n);
    assert.ok(!(n in spellDataForClass("Wizard")) && !(n in spellDataForClass("Sorcerer", true)), n + " isn't on the wizard or sorcerer list");
  }
  assert.deepEqual(H.classExtraSpellLists({ name: "Wizard", subclass: "Chronurgy Magic", level: 2 }), ["Dunamancy"]);
  assert.deepEqual(H.classExtraSpellLists({ name: "Wizard", subclass: "Graviturgy Magic", level: 2 }), ["Dunamancy"]);
  assert.deepEqual(H.classExtraSpellLists({ name: "Wizard", subclass: "School of Evocation", level: 2 }), []);
  assert.deepEqual(H.classExtraSpellLists({ name: "Wizard", subclass: "Chronurgy Magic", level: 1 }), [], "not before the subclass is chosen at 2");

  // The spellbook step at wizard 3 (up to 2nd-level spells): only those two subclasses see them, tagged.
  const offered = (subclass) => {
    const c = makeChar([{ name: "Wizard", subclass, level: 2 }]);
    const sec = section(planFor(c, "Wizard"), "spellbook");
    return { names: sec.names, tags: sec.tags };
  };
  const evoker = offered("School of Evocation");
  assert.ok(!book.some((n) => evoker.names.includes(n)), "an Evoker is not offered any");
  for(const sub of ["Chronurgy Magic", "Graviturgy Magic"]){
    const o = offered(sub);
    for(const n of ["Gift of Alacrity", "Magnify Gravity", "Fortune's Favor", "Immovable Object", "Wristpocket"]) assert.ok(o.names.includes(n), sub + ": " + n);
    for(const n of ["Pulse Wave", "Gravity Fissure"]) assert.ok(!o.names.includes(n), sub + ": " + n + " is above 2nd level");
    assert.ok(o.names.includes("Fireball") === false && o.names.includes("Shield"), sub + " still gets the ordinary wizard list");
    assert.deepEqual(o.tags["Wristpocket"], ["Dunamancy spell"], sub + ": tagged as a Dunamancy spell");
  }
});

test("favourite spells: a new character starts with none, an older save gets the list", () => {
  assert.deepEqual(newCharacter("Fav").favSpells, []);
  const old = newCharacter("Old");
  delete old.favSpells;
  ensureShape(old);
  assert.deepEqual(old.favSpells, []);
  const kept = Object.assign(newCharacter("Kept"), { favSpells: ["bless"] });
  ensureShape(kept);
  assert.deepEqual(kept.favSpells, ["bless"]);
});
