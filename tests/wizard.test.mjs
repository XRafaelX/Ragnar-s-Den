/* Class automation Phase 12, the Wizard (2026-10-30): every feature checked
   against the books on 5etools' data, and what the sheet now does with the
   ones that were text only: Arcane Recovery's sheet, Overchannel, the Arcane
   Ward, Portent, Grim Harvest, War Magic, the transmuter's stone, Chronal
   Shift, the Graviturgy effects and the notes on spell cards. */
import { test } from "node:test";
import assert from "node:assert/strict";
import * as H from "../js/core/helpers.js";
import { circleSpellNote, spellDamageTypes, awakenedSpellbookTypes, scrivenerSpells } from "../js/core/spell-scaling.js";
import { SPELL_DATA } from "../js/data/spells.js";
import { abilityScore } from "../js/core/ability-scores.js";
import { newCharacter, ensureShape } from "../js/core/character.js";
import { state } from "../js/core/state.js";
import { performRoll } from "../js/dice/dice.js";
import { withFakeDom } from "./fake-dom.mjs";
import { wizardDamageReactions, wizardResourceRow } from "../js/render/panels/wizard.js";
import { characterCompanions, changeCompanionCount, setCompanionHp, restoreCompanions } from "../js/core/companions.js";

const ABIL = { str: 8, dex: 14, con: 14, int: 18, wis: 12, cha: 10 };
function wiz(sub, lv, extra = {}){
  const c = newCharacter("Z");
  c.classes = [{ name: "Wizard", subclass: sub, level: lv }];
  c.abilities = Object.assign({}, ABIL);
  c.hp = { max: 6 * lv, current: 6 * lv, temp: 0 };
  c.speed = 30;
  Object.assign(c, extra);
  const out = ensureShape(c);
  const slots = H.computeSpellSlots(out.classes).slots;
  for(let i = 1; i <= 9; i++) out.spellcasting.slots[i].max = slots[i] || 0;
  return out;
}
const feature = (c, name) => H.getAllCharacterFeatures(c).find((f) => f.name === name);
const res = (c, key) => H.characterResources(c).find((x) => x.key === key);

test("Arcane Recovery: the book's budget, half the wizard level rounded up", () => {
  assert.equal(H.arcaneRecoveryBudget(wiz("School of Evocation", 4)), 2);
  assert.equal(H.arcaneRecoveryBudget(wiz("School of Evocation", 5)), 3);
  const c = wiz("School of Evocation", 4);
  c.spellcasting.slots[1].used = 2;
  assert.equal(H.recoverSlots(c, { 1: 2 }, H.arcaneRecoveryBudget(c)), true);
  assert.equal(c.spellcasting.slots[1].used, 0);
});

test("Overchannel: free once, then 2d12, 3d12... per spell level", () => {
  const c = wiz("School of Evocation", 14);
  assert.equal(H.overchannelDice(c, 3), 0);
  c.overchannels = 1;
  assert.equal(H.overchannelDice(c, 3), 6);
  c.overchannels = 2;
  assert.equal(H.overchannelDice(c, 3), 9);
  assert.match(circleSpellNote(c, "Fireball"), /Sculpt Spells: up to 4 creatures/);
});

test("the Arcane Ward takes damage first and refills from abjuration spells", () => {
  const c = wiz("School of Abjuration", 6);
  const ward = res(c, "Wizard:arcane_ward");
  assert.equal(ward.max, 16);
  assert.equal(H.wardAbsorb(c, 10), 10, "no ward until it's created");
  c.arcaneWard = true;
  assert.equal(H.wardAbsorb(c, 10), 0);
  assert.equal(H.wardAbsorb(c, 10), 4);
  H.restoreWard(c, 3);
  assert.equal(res(c, "Wizard:arcane_ward").used, 10);
  assert.match(circleSpellNote(c, "Shield"), /Arcane Ward: casting it gives your ward 2/);
  assert.match(circleSpellNote(wiz("School of Abjuration", 10), "Counterspell"), /Improved Abjuration: add 4/);
});

test("Spell Resistance and Inured to Undeath", () => {
  const abj = wiz("School of Abjuration", 14);
  assert.ok(H.featureResistances(abj).some((r) => /spells/.test(r.type)));
  assert.ok(H.advantagesFor(abj).some((a) => a.name === "Spell Resistance" && a.when));
  assert.ok(H.featureResistances(wiz("School of Necromancy", 10)).some((r) => r.type === "necrotic"));
});

test("Portent: two dice, three from 14, rolled in the Portent window; a tap marks one used and takes it back (PHB p. 116)", () => {
  const c = wiz("School of Divination", 2);
  assert.equal(H.portentDice(c), null, "not rolled yet");
  assert.equal(H.rollPortent(c).length, 2);
  assert.equal(H.rollPortent(wiz("School of Divination", 14)).length, 3);
  assert.equal(H.rollPortent(wiz("School of Evocation", 2)), null);
  c.portent = [17, 4];
  H.togglePortentUsed(c, 0);
  assert.deepEqual(H.portentDice(c), [{ n: 17, used: true }, { n: 4, used: false }]);
  assert.equal(res(c, "Wizard:portent").used, 1, "the row's dots follow");
  H.togglePortentUsed(c, 1);
  assert.equal(res(c, "Wizard:portent").used, 2);
  H.togglePortentUsed(c, 0);
  assert.deepEqual(c.portentUsed, [1], "taken back");
  assert.equal(res(c, "Wizard:portent").used, 1);
  H.togglePortentUsed(c, 5);
  assert.deepEqual(c.portentUsed, [1], "no such die");
  assert.equal(res(c, "Wizard:portent").ownControls, true, "no use and regain arrows on its row");
});

test("Portent: an older save's die set aside goes back with the others, one used before keeps its use, broken values go", () => {
  const old = ensureShape(Object.assign(newCharacter("Old"), { classes: [{ name: "Wizard", subclass: "School of Divination", level: 2 }], portent: [4], portentReady: 17 }));
  assert.deepEqual(old.portent, [4, 17]);
  assert.equal(old.portentReady, undefined);
  // (A save from before kept only the dice not used: [4] with one use spent.)
  const used = wiz("School of Divination", 2, { portent: [4] });
  used.resourcesUsed["Wizard:portent"] = 1;
  H.togglePortentUsed(used, 0);
  assert.equal(res(used, "Wizard:portent").used, 2);
  H.togglePortentUsed(used, 0);
  assert.equal(res(used, "Wizard:portent").used, 1);
  const broken = ensureShape(Object.assign(newCharacter("B"), { portent: [4, 30], portentUsed: [0] }));
  assert.equal(broken.portent, undefined);
  assert.equal(broken.portentUsed, undefined);
  const marks = ensureShape(Object.assign(newCharacter("M"), { portent: [4, 9], portentUsed: [1, 1, 7, "x"] }));
  assert.deepEqual(marks.portentUsed, [1]);
});

test("Portent's window: the dice are rolled the first time it opens after a long rest, then only shown, and nothing changes a d20 roll", (t) => {
  const c = wiz("School of Divination", 2, { rollLog: [] });
  state.characters = [c]; state.activeId = c.id;
  const rand = Math.random;
  try {
    withFakeDom(t, (byId, made) => {
      Math.random = () => 0.5;
      wizardResourceRow(c, res(c, "Wizard:portent"));
      made.find((el) => el.title === "After a long rest").click();
      assert.deepEqual(c.portent, [11, 11]);
      assert.ok(c.rollLog.some((e) => e.label === "Portent" && e.detail === "Rolled 11 and 11."));
      t.mock.timers.tick(1000); // (they land)
      made.filter((el) => el.className === "portent-die")[1].click();
      assert.deepEqual(c.portentUsed, [1]);
      Math.random = () => 0.95;
      wizardResourceRow(c, res(c, "Wizard:portent"));
      made.filter((el) => el.className === "btn small portent-open").pop().click();
      assert.deepEqual(c.portent, [11, 11], "opened again: the same dice");
      // A d20 roll is rolled as usual.
      Math.random = () => 0;
      performRoll(20, 1, 5, "none", "Dagger: Attack");
      t.mock.timers.tick(5000);
    });
  } finally { Math.random = rand; state.characters = []; state.activeId = null; }
  assert.equal(c.rollLog.find((e) => e.label === "Dagger: Attack").detail, "[1] +5 = 6");
  H.longRest(c);
  assert.equal(H.portentDice(c), null, "a long rest: new dice to roll");
});

test("Expert Divination: only spent slots lower than the one the spell used, 5th at most (PHB p. 116)", () => {
  const c = wiz("School of Divination", 13);
  [1, 2, 6].forEach((l) => { c.spellcasting.slots[l].used = 1; });
  // A 2nd-level slot gives back a 1st; a 3rd a 1st or 2nd; a 7th never the 6th.
  assert.deepEqual(H.expertDivinationChoices(c), [
    {cast: 2, regain: [1]}, {cast: 3, regain: [1, 2]}, {cast: 4, regain: [1, 2]}, {cast: 5, regain: [1, 2]},
    {cast: 6, regain: [1, 2]}, {cast: 7, regain: [1, 2]}]);
  c.spellcasting.slots[1].used = 0; c.spellcasting.slots[2].used = 0;
  assert.deepEqual(H.expertDivinationChoices(c), [], "only a 6th spent: nothing to get back");
});

test("Song of Defense: only while the Bladesong is on, from level 10, a slot taking 5 x its level off (Tasha's, Bladesinging)", () => {
  const c = wiz("Bladesinging", 10);
  assert.deepEqual(H.songOfDefenseSlots(c), [], "no Bladesong, no reaction");
  assert.deepEqual(wizardDamageReactions(c, 20), []);
  assert.equal(H.startEffect(c, "bladesong"), true);
  const offers = wizardDamageReactions(c, 20);
  assert.deepEqual(offers.map((o) => o.label), ["Song of Defense: a 1st-level slot (take 15)", "Song of Defense: a 2nd-level slot (take 10)",
    "Song of Defense: a 3rd-level slot (take 5)", "Song of Defense: a 4th-level slot (take 0)"], "no 5th: the 4th already stops it all");
  assert.equal(offers[1].use(), 10);
  assert.equal(c.spellcasting.slots[2].used, 1, "the slot is spent");
  const nine = wiz("Bladesinging", 9);
  H.startEffect(nine, "bladesong");
  assert.deepEqual(H.songOfDefenseSlots(nine), [], "not before level 10");
});

test("Projected Ward: the ward takes a creature's damage, the creature the rest (PHB p. 115)", () => {
  const c = wiz("School of Abjuration", 6, { arcaneWard: true });
  assert.equal(H.wardLeft(c), 16, "2 x 6 + INT 4");
  assert.equal(H.hasProjectedWard(c), true);
  assert.deepEqual(H.projectWard(c, 10), { ward: 10, them: 0 });
  assert.deepEqual(H.projectWard(c, 10), { ward: 6, them: 4 }, "only what's left");
  assert.equal(H.wardLeft(c), 0);
  assert.equal(H.hasProjectedWard(wiz("School of Abjuration", 5, { arcaneWard: true })), false, "from level 6");
  assert.equal(H.hasProjectedWard(wiz("School of Abjuration", 6)), false, "the ward isn't up");
});

test("The 2024 Abjurer spends a slot to restore the ward, the 2014 school doesn't (PHB 2024, Abjurer)", () => {
  const a = wiz("Abjurer", 3, { arcaneWard: true });
  a.classes[0].edition = "2024";
  assert.equal(H.wardSlotRefill(a), true);
  assert.equal(H.wardSlotRefill(wiz("School of Abjuration", 3, { arcaneWard: true })), false);
  assert.equal(H.wardSlotRefill(wiz("Abjurer", 3)), false, "no ward yet");
});

test("Inured to Undeath: exhaustion 4 doesn't halve a necromancer 10's hit point maximum (PHB p. 119)", () => {
  const nec = wiz("School of Necromancy", 10, { exhaustion: 4 });
  assert.equal(H.maxHp(nec), 60);
  assert.equal(H.hpMaxHalved(nec), false);
  const young = wiz("School of Necromancy", 9, { exhaustion: 4 });
  assert.equal(H.maxHp(young), 27, "54 halved, before level 10");
});

/* Order of Scribes (Tasha's): a book of six spells. */
const BOOK = ["Magic Missile", "Burning Hands", "Ice Knife", "Shield", "Find Familiar", "Shatter", "Misty Step", "Snilloc's Snowball Swarm", "Lightning Bolt"];
function scribe(lv){
  const c = wiz("Order of Scribes", lv);
  c.spells = BOOK.map((name) => ({ name, level: SPELL_DATA[name].level, learnedBy: "Wizard" }));
  return c;
}

test("Awakened Spellbook: another type from a book spell of the slot's level (Tasha's, Order of Scribes)", () => {
  assert.deepEqual(spellDamageTypes(SPELL_DATA["Ice Knife"].summary), ["cold", "piercing"]);
  assert.deepEqual(spellDamageTypes(SPELL_DATA["Shield"].summary), []);
  const c = scribe(5);
  assert.deepEqual(awakenedSpellbookTypes(c, "Magic Missile"), [
    { level: 1, types: ["cold", "fire", "piercing"] },
    { level: 2, types: ["cold", "thunder"] },
    { level: 3, types: ["lightning"] }], "only up to the highest slot it has");
  assert.deepEqual(awakenedSpellbookTypes(c, "Shield"), [], "no damage, nothing to swap");
  assert.match(circleSpellNote(c, "Magic Missile"), /Awakened Spellbook: with your book in hand, it can deal cold, fire or piercing damage instead with a 1st-level slot, or cold or thunder damage instead with a 2nd-level slot, or lightning damage instead with a 3rd-level slot\./);
  const one = scribe(1);
  assert.deepEqual(awakenedSpellbookTypes(one, "Magic Missile"), [], "from level 2");
});

test("Master Scrivener: a 1st- or 2nd-level action spell onto a scroll, gone when read or at the next long rest (Tasha's, Order of Scribes)", () => {
  const c = scribe(10);
  assert.deepEqual(scrivenerSpells(c).map((x) => x.name), ["Burning Hands", "Ice Knife", "Magic Missile", "Shatter", "Snilloc's Snowball Swarm"],
    "no Shield (a reaction), Find Familiar (an hour), Misty Step (a bonus action) or Lightning Bolt (3rd)");
  assert.equal(res(c, "Wizard:master_scrivener").max, 1);
  const item = H.writeScroll(c, "Shatter", 2);
  assert.equal(item.name, "Scroll of Shatter");
  assert.equal(item.scrivenerLevel, 3, "one level higher");
  assert.equal(H.resourceLeft(c, "Wizard:master_scrivener"), 0);
  H.writeScroll(c, "Ice Knife", 1);
  assert.deepEqual(c.inventory.filter((i) => i.scrivener).map((i) => i.name), ["Scroll of Ice Knife"], "a new one replaces the old");
  assert.equal(H.readScroll(c, c.inventory.find((i) => i.scrivener)), true);
  assert.equal(c.inventory.some((i) => i.scrivener), false, "read, it's gone");
  H.writeScroll(c, "Magic Missile", 1);
  const rest = H.longRest(c);
  assert.deepEqual(rest.scrolls, ["Scroll of Magic Missile"]);
  assert.equal(c.inventory.some((i) => i.scrivener), false, "the long rest took it");
  assert.equal(H.resourceLeft(c, "Wizard:master_scrivener"), 1, "and a new one can be written");
});

test("Manifest Mind on Active effects, and One with the Word only while it's out (Tasha's, Order of Scribes)", (t) => {
  const c = scribe(14);
  state.characters = [c];
  state.activeId = c.id;
  assert.equal(H.oneWithTheWordReady(c), false, "the mind isn't manifested");
  assert.deepEqual(wizardDamageReactions(c, 30), []);
  assert.equal(H.startEffect(c, "manifest_mind"), true);
  assert.equal(H.resourceLeft(c, "Wizard:manifest_mind"), 0, "the free use");
  H.endEffect(c, "manifest_mind");
  assert.equal(H.startEffect(c, "manifest_mind"), true, "again with a slot");
  assert.equal(c.spellcasting.slots[1].used, 1);
  const offers = wizardDamageReactions(c, 30);
  assert.deepEqual(offers.map((o) => o.label), ["One with the Word: prevent all of it"]);
  let left;
  withFakeDom(t, () => {
    left = offers[0].use();
    t.mock.timers.tick(5000);
  });
  assert.equal(left, 0, "no damage");
  assert.ok(c.rollLog.some((e) => /^One with the Word: spell levels your book loses/.test(e.label)), "the 3d6 is rolled");
  assert.equal(H.effectOn(c, "manifest_mind"), false, "the mind is dismissed");
  assert.equal(H.oneWithTheWordReady(c), false, "once per long rest");
  assert.equal(H.oneWithTheWordReady(scribe(13)), false, "from level 14");
});

test("The Third Eye's sights", () => {
  const c = wiz("School of Divination", 10);
  H.startEffect(c, "third_eye", "Darkvision");
  assert.match(H.getCharacterSenses(c), /Darkvision 60 ft/);
  const e = wiz("School of Divination", 10);
  H.startEffect(e, "third_eye", "See Invisibility");
  assert.match(H.getCharacterSenses(e), /See invisibility 10 ft/);
  assert.match(circleSpellNote(c, "Augury"), /Expert Divination/);
  assert.equal(circleSpellNote(c, "Detect Magic"), "");
});

test("Grim Harvest: twice the level, three times for necromancy", () => {
  assert.equal(H.grimHarvest(3, false), 6);
  assert.equal(H.grimHarvest(3, true), 9);
  assert.match(circleSpellNote(wiz("School of Necromancy", 6), "Animate Dead"), /\+6 hit points and \+3/);
});

test("War Magic: Durable Magic's +2 while concentrating, Arcane Deflection's +2 AC, surges on rests", () => {
  const c = wiz("War Magic", 10);
  const ac = H.computeArmorClass(c).value, save = H.computeSave(c, "dex").value;
  H.startConcentration(c, "Fly");
  assert.equal(H.computeArmorClass(c).value, ac + 2);
  assert.equal(H.computeSave(c, "dex").value, save + 2);
  H.endConcentration(c);
  assert.equal(H.computeArmorClass(c).value, ac, "not without concentration");
  H.startConcentration(c, "Fly");
  H.startEffect(c, "arcane_deflection");
  assert.equal(H.computeArmorClass(c).value, ac + 4);
  assert.equal(H.powerSurgeDamage(c), 5);
  assert.equal(H.deflectingShroud(wiz("War Magic", 14)), 7);
  H.surgesOnRest(c, "long", 4);
  assert.equal(res(c, "Wizard:power_surges").used, 3);
  c.resourcesUsed["Wizard:power_surges"] = 4;
  H.surgesOnRest(c, "short", 4);
  assert.equal(res(c, "Wizard:power_surges").used, 3);
  c.resourcesUsed["Wizard:power_surges"] = 2;
  H.surgesOnRest(c, "short", 4);
  assert.equal(res(c, "Wizard:power_surges").used, 2, "a short rest only helps with none left");
});

test("Shapechanger: Polymorph on yourself, a beast of CR 1 or lower, with your concentration (PHB p. 119)", () => {
  const c = wiz("School of Transmutation", 10);
  const forms = H.shapechangerForms(c).map((f) => f.name);
  assert.ok(forms.includes("Brown Bear") && forms.includes("Giant Eagle"), "flying ones too");
  assert.ok(!forms.includes("Polar Bear") && !forms.includes("Air Elemental"));
  assert.deepEqual(H.shapechangerForms(wiz("School of Transmutation", 9)), []);
  H.startConcentration(c, "Fly");
  assert.deepEqual(H.startShapechange(c, "Brown Bear"), { ended: "Concentration on Fly" });
  assert.deepEqual(c.wildShape, { form: "Brown Bear", max: 34, normal: 60, polymorph: true });
  assert.equal(c.hp.current, 34);
  assert.deepEqual(H.concentratingOn(c), { name: "Polymorph", shape: true });
  assert.equal(abilityScore(c, "str"), 19);
  assert.equal(abilityScore(c, "int"), 2, "mental scores too");
  assert.equal(H.resourceLeft(c, "Wizard:shapechanger"), 0);
  assert.equal(H.shapechangeProblem(c), "You're already in another form.");
  // Damage: the form takes it and Polymorph needs a save, then the form drops and it ends.
  assert.deepEqual(H.takeDamage(c, 10).concentration, { name: "Polymorph", dc: 10 });
  assert.equal(c.hp.current, 24);
  const down = H.takeDamage(c, 30);
  assert.equal(down.turnedBack, true);
  assert.equal(down.concentrationEnded, "Concentration on Polymorph");
  assert.equal(c.wildShape, undefined);
  assert.equal(c.hp.current, 54, "6 carried over");
  assert.equal(abilityScore(c, "int"), 18);
  // Losing concentration turns you back; a save made after all brings the form back.
  H.shortRest(c);
  H.startShapechange(c, "Wolf");
  const held = H.endConcentration(c);
  assert.equal(c.wildShape, undefined);
  assert.equal(c.hp.current, 54);
  H.restoreConcentration(c, held);
  assert.equal(c.wildShape.form, "Wolf");
  assert.equal(c.hp.current, 11);
});

test("the transmuter's stone: each benefit where it applies", () => {
  const c = wiz("School of Transmutation", 6, { stoneBenefit: "CON saves" });
  assert.equal(H.computeSave(c, "con").prof, true);
  c.stoneBenefit = "Speed";
  assert.equal(H.computeSpeed(c).value, 40);
  c.stoneBenefit = "Fire";
  assert.ok(H.effectResistances(c).some((r) => r.type === "fire"));
  c.stoneBenefit = "Darkvision";
  assert.match(H.getCharacterSenses(c), /Darkvision 60 ft/);
  H.consumeStone(c);
  assert.equal(H.stoneBenefit(c), "");
  assert.equal(H.stoneBenefit(wiz("School of Transmutation", 5, { stoneBenefit: "Fire" })), "");
});

test("features that show their numbers", () => {
  assert.equal(feature(wiz("School of Enchantment", 2), "Hypnotic Gaze").dcs[0].chip, "WIS DC 14");
  assert.equal(feature(wiz("School of Necromancy", 14), "Command Undead").dcs[0].chip, "CHA DC 17");
  assert.equal(feature(wiz("Chronurgy Magic", 6), "Momentary Stasis").dcs[0].chip, "CON DC 15");
  assert.equal(feature(wiz("Graviturgy Magic", 14), "Event Horizon").dcs[0].chip, "STR DC 17");
  assert.ok(H.advantagesFor(wiz("Order of Scribes", 14)).some((a) => a.name === "One with the Word"));
  assert.match(circleSpellNote(wiz("School of Enchantment", 10), "Charm Person"), /Split Enchantment/);
  assert.match(circleSpellNote(wiz("School of Conjuration", 14), "Conjure Animals"), /30 temporary hit points/);
});

test("Event Horizon: a 3rd-level or higher slot pays once the use is gone", () => {
  const c = wiz("Graviturgy Magic", 14);
  c.resourcesUsed = { "Wizard:event_horizon": 1 };
  c.spellcasting.slots[3].used = c.spellcasting.slots[3].max;
  assert.equal(H.startEffect(c, "event_horizon"), true);
  assert.equal(c.spellcasting.slots[4].used, 1);
});

test("Convergent Future: from Chronurgy 14, a level of exhaustion each time, 6 at most (EGtW, Chronurgy Magic)", () => {
  const c = wiz("Chronurgy Magic", 14);
  assert.equal(H.hasConvergentFuture(c), true);
  assert.equal(H.hasConvergentFuture(wiz("Chronurgy Magic", 13)), false);
  assert.equal(H.convergeFuture(c), 1);
  c.exhaustion = 6;
  assert.equal(H.convergeFuture(c), 6, "no level past 6");
});

test("Benign Transposition comes back after a conjuration spell, and Momentary Stasis uses the spell save DC (PHB p. 116, EGtW)", () => {
  const c = wiz("School of Conjuration", 6);
  assert.equal(H.transpositionBack(c), false, "not spent");
  H.spendResource(c, "Wizard:benign_transposition", 1);
  assert.equal(H.resourceLeft(c, "Wizard:benign_transposition"), 0);
  assert.equal(H.transpositionBack(c), true);
  assert.equal(H.resourceLeft(c, "Wizard:benign_transposition"), 1);
  const t = wiz("Chronurgy Magic", 6);
  assert.equal(H.wizardDc(t), 15, "8 + 3 + INT 4");
  assert.equal(res(t, "Wizard:momentary_stasis").max, 4, "INT modifier uses");
});

test("Chronal Shift has two uses", () => {
  assert.equal(H.chronalShiftLeft(wiz("Chronurgy Magic", 2)), 2);
  assert.equal(H.chronalShiftLeft(wiz("School of Evocation", 2)), 0);
});

test("Undead Thralls: Animate Dead's skeletons and zombies with the wizard level on HP and the proficiency bonus on damage (PHB p. 119, MM p. 272, 316)", () => {
  assert.equal(characterCompanions(wiz("School of Necromancy", 5)).length, 0, "from level 6");
  const c = wiz("School of Necromancy", 6);
  const thralls = () => Object.fromEntries(characterCompanions(c).map((x) => [x.def.id, x]));
  let t = thralls();
  assert.deepEqual(Object.keys(t).sort(), ["thrall_skeleton", "thrall_zombie"]);
  assert.equal(t.thrall_skeleton.stats.count, 0, "none at first");
  assert.deepEqual(t.thrall_skeleton.hp, []);
  const skel = t.thrall_skeleton.stats, zom = t.thrall_zombie.stats;
  assert.equal(skel.hp, 13 + 6);
  assert.equal(zom.hp, 22 + 6);
  assert.deepEqual(skel.attacks.map((a) => [a.name, a.toHit, a.dice, a.bonus]), [["Shortsword", 4, "1d6", 2 + 3], ["Shortbow", 4, "1d6", 2 + 3]]);
  assert.deepEqual(zom.attacks.map((a) => [a.name, a.toHit, a.bonus]), [["Slam", 3, 1 + 3]], "to hit stays as printed");
  assert.equal(skel.ac, 13); assert.equal(zom.ac, 8);
  assert.ok(zom.traits.some((x) => x.name === "Undead Fortitude"));
  assert.match(skel.vulnerabilities, /bludgeoning/);
  // How many: one more comes at full HP, one fewer drops a destroyed one first.
  for(let i = 0; i < 3; i++) changeCompanionCount(c, "thrall_skeleton", 1, 20);
  t = thralls();
  assert.equal(t.thrall_skeleton.stats.count, 3);
  assert.deepEqual(t.thrall_skeleton.hp, [19, 19, 19]);
  setCompanionHp(c, "thrall_skeleton", 0, 7, 19);
  setCompanionHp(c, "thrall_skeleton", 1, 0, 19);
  changeCompanionCount(c, "thrall_skeleton", -1, 20);
  assert.deepEqual(thralls().thrall_skeleton.hp, [7, 19]);
  changeCompanionCount(c, "thrall_skeleton", -1, 20);
  assert.deepEqual(thralls().thrall_skeleton.hp, [7], "then the last");
  // A long rest heals them and keeps how many there are.
  restoreCompanions(c);
  assert.deepEqual(thralls().thrall_skeleton.hp, [19]);
  changeCompanionCount(c, "thrall_skeleton", -1, 20);
  changeCompanionCount(c, "thrall_skeleton", -1, 20);
  assert.equal(thralls().thrall_skeleton.stats.count, 0, "never below none");
  c.companions.thrall_zombie = { hp: [], count: 99 };
  assert.equal(thralls().thrall_zombie.stats.count, 20, "a broken import stops at the most");
  c.companions.thrall_zombie.count = "x";
  assert.equal(thralls().thrall_zombie.stats.count, 0);
  // The wizard level grows their hit points.
  assert.equal(characterCompanions(wiz("School of Necromancy", 11)).find((x) => x.def.id === "thrall_zombie").stats.hp, 33);
});

/* Shapechanger's Polymorph card on Vitals, drawn like a Wild Shape form's
   card (2026-12-24): titled with the spell and the beast, a plain Max HP
   tile (Vitals' HP box right above tracks the hit points), and Turn back
   ending the spell and its concentration. */
import { renderPolymorphCard } from "../js/render/panels/wild-shape.js";
test("Shapechanger: the Polymorph card, laid out like a Wild Shape form's", (t) => {
  const c = wiz("School of Transmutation", 10);
  assert.ok(H.startShapechange(c, "Wolf"));
  withFakeDom(t, (byId, made) => {
    assert.ok(renderPolymorphCard(c));
    const texts = made.map((e) => e.textContent).filter((x) => typeof x === "string");
    assert.ok(texts.includes("Polymorph: Wolf"), "titled with the spell and the beast");
    assert.ok(texts.includes("Polymorph · Medium beast · CR 1/4 · up to 1 hour"));
    assert.ok(texts.some((x) => /^Your own hit points: \d+\. You can't speak or cast spells, and your gear does nothing\.$/.test(x)), texts.join(" | "));
    assert.ok(made.some((e) => e.className === "comp-tile comp-tile-hp"), "a Max HP tile");
    assert.ok(!made.some((e) => /\bws-hp\b/.test(e.className)), "no second hit point tracker on Vitals");
    assert.equal(made.filter((e) => e.className === "btn small inv-roll-btn").length, 2, "the wolf's bite: Attack and Damage buttons");
    const back = made.find((e) => e.title === "End the spell (no action needed)");
    assert.ok(back, "Turn back ends the spell");
    back.click();
  });
  assert.equal(c.wildShape, undefined);
  assert.ok(!H.concentratingOn(c), "and Polymorph's concentration");
});
/* Polymorph replaces your statistics with the beast's (PHB p. 266): its
   printed skill bonuses, none of your own proficiencies. */
test("Shapechanger: the beast's own skill bonuses", () => {
  const c = wiz("School of Transmutation", 10);
  c.skillProfs = Object.assign({}, c.skillProfs, { Arcana: { prof: true, expertise: false }, Perception: { prof: true, expertise: false } });
  assert.equal(H.skillCheck(c, "Perception").value, 5, "your own: WIS +1, proficiency +4");
  assert.ok(H.startShapechange(c, "Wolf"));
  assert.equal(H.skillCheck(c, "Perception").value, 3, "the wolf's Perception +3, not your proficiency");
  assert.equal(H.skillCheck(c, "Stealth").value, 4, "the wolf's Stealth +4");
  assert.equal(H.skillCheck(c, "Arcana").value, -4, "INT 3 and no proficiency of yours");
  assert.equal(H.skillCheck(c, "Perception").breakdown, "Wolf's bonus (+3)");
  H.endWildShape(c);
  assert.equal(H.skillCheck(c, "Perception").value, 5, "back to your own");
});

/* Polymorph's saves are the beast's (PHB p. 266): none of the beasts it
   can become has a save proficiency in the Monster Manual, so each save is
   the beast's ability modifier, with none of the wizard's proficiencies. */
test("Shapechanger: the beast's own saving throws", () => {
  const c = wiz("School of Transmutation", 10);
  c.saveProfs = Object.assign({}, c.saveProfs, { int: true, wis: true });   // (a wizard's, ticked when made in the app)
  assert.equal(H.computeSave(c, "int").value, 8, "your own: INT +4, proficiency +4");
  assert.equal(H.computeSave(c, "int").prof, true);
  assert.ok(H.startShapechange(c, "Wolf"));
  assert.deepEqual(["str", "dex", "con", "int", "wis", "cha"].map((k) => H.computeSave(c, k).value), [1, 2, 1, -4, 1, -2], "the wolf's modifiers");
  const int = H.computeSave(c, "int");
  assert.equal(int.prof, false, "no proficiency of yours");
  assert.equal(int.beast, "Wolf");
  assert.equal(int.breakdown, "Wolf's INT (-4)");
  assert.equal(H.concentrationSaveRoll(c).bonus, 1, "Polymorph's concentration save uses the wolf's CON");
  H.endWildShape(c);
  assert.equal(H.computeSave(c, "int").value, 8, "back to your own");
});
