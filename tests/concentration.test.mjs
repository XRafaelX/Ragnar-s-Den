/* Concentration (2026-12-07): one spell or effect at a time, the
   Constitution save when you take damage (DC 10 or half the damage, 30 at
   most on the 2024 rules: PHB p. 203, PHB 2024 Rules Glossary), and what
   ends it: another concentration spell or effect, 0 hit points, being
   incapacitated, a long rest and a rage. */
import { test } from "node:test";
import assert from "node:assert/strict";
import * as H from "../js/core/helpers.js";
import { newCharacter, ensureShape } from "../js/core/character.js";
import { state } from "../js/core/state.js";
import { performRoll } from "../js/dice/dice.js";
import { armSmite, landSmite, castSmiteNow, endSmite, smiteSpellDef } from "../js/core/smites.js";
import { withFakeDom } from "./fake-dom.mjs";
import { rollConcentrationSave } from "../js/render/panels/sheet-rolls.js";

const ABIL = { str: 10, dex: 14, con: 14, int: 18, wis: 12, cha: 16 };
function hero(cls, sub, lv, extra = {}){
  const c = newCharacter("K");
  c.classes = [{ name: cls, subclass: sub, level: lv }];
  c.abilities = Object.assign({}, ABIL);
  c.hp = { max: 40, current: 40, temp: 0 };
  Object.assign(c, extra);
  const out = ensureShape(c);
  const slots = H.computeSpellSlots(out.classes).slots;
  for(let i = 1; i <= 9; i++) out.spellcasting.slots[i].max = slots[i] || 0;
  return out;
}

test("one at a time: a new one ends the old, and End stops it", () => {
  const c = hero("Cleric", "Life Domain", 5);
  assert.equal(H.concentratingOn(c), null);
  assert.equal(H.startConcentration(c, "Bless"), "");
  assert.equal(H.concentratingOn(c).name, "Bless");
  assert.equal(H.startConcentration(c, "Spirit Guardians"), "Concentration on Bless", "Bless ends");
  assert.equal(H.concentratingOn(c).name, "Spirit Guardians");
  assert.equal(H.endConcentration(c).concentration.name, "Spirit Guardians");
  assert.equal(H.concentratingOn(c), null);
  assert.equal(H.endConcentration(c), null, "nothing to end");
});

test("the save's DC: 10 or half the damage, 30 at most on the 2024 rules", () => {
  const old = hero("Wizard", "School of Evocation", 5);
  assert.equal(H.concentrationDc(old, 7), 10);
  assert.equal(H.concentrationDc(old, 25), 12, "half, rounded down");
  assert.equal(H.concentrationDc(old, 80), 40, "the 2014 rule has no top");
  const now = hero("Wizard", "Evoker", 5);
  now.classes[0].edition = "2024";
  assert.equal(H.concentrationDc(now, 80), 30);
});

test("taking damage asks for the save, temporary HP or not, but not when the Arcane Ward takes it all", () => {
  const c = hero("Cleric", "Life Domain", 5, { hp: { max: 40, current: 40, temp: 5 } });
  H.startConcentration(c, "Bless");
  assert.deepEqual(H.takeDamage(c, 4).concentration, { name: "Bless", dc: 10 }, "the temporary HP took it: still a save");
  assert.deepEqual(H.takeDamage(c, 30).concentration, { name: "Bless", dc: 15 });
  assert.equal(H.concentratingOn(c).name, "Bless", "the save decides, not the damage");
  const ward = hero("Wizard", "School of Abjuration", 2, { arcaneWard: true });
  H.startConcentration(ward, "Fly");
  assert.equal(H.takeDamage(ward, 3).concentration, undefined, "the ward took all of it");
  assert.equal(H.takeDamage(ward, 20).concentration.dc, 10, "what got past the ward");
});

test("dropping to 0 hit points ends it (unconscious), with no save", () => {
  const c = hero("Cleric", "Life Domain", 5);
  H.startConcentration(c, "Bless");
  const hit = H.takeDamage(c, 50);
  assert.equal(hit.wentDown, true);
  assert.equal(hit.concentration, undefined);
  assert.equal(hit.concentrationEnded, "Concentration on Bless");
  assert.equal(H.concentratingOn(c), null);
});

test("Focused Conjuration: damage can't break a conjuration spell (PHB p. 116)", () => {
  const c = hero("Wizard", "School of Conjuration", 10);
  H.startConcentration(c, "Cloudkill");
  assert.deepEqual(H.takeDamage(c, 12).concentration, { name: "Cloudkill", dc: 0, safe: "Focused Conjuration" });
  H.startConcentration(c, "Fly");
  assert.equal(H.takeDamage(c, 12).concentration.dc, 10, "Fly is transmutation");
});

test("an effect that needs concentration takes it over, and losing it ends the effect", () => {
  const c = hero("Wizard", "Graviturgy Magic", 14);
  H.startConcentration(c, "Fly");
  assert.equal(H.startEffect(c, "event_horizon"), true);
  assert.deepEqual(H.concentratingOn(c), { name: "Event Horizon", effect: "event_horizon" }, "Fly ended");
  const held = H.endConcentration(c);
  assert.equal(H.effectOn(c, "event_horizon"), false, "the effect ends with it");
  assert.equal(H.restoreConcentration(c, held), true);
  assert.equal(H.effectOn(c, "event_horizon"), true, "a save made after all brings both back");
  H.endEffect(c, "event_horizon");
  assert.equal(H.concentratingOn(c), null, "ending the effect frees your concentration");
});

test("being incapacitated, a long rest and a rage end it, a short rest doesn't", () => {
  const c = hero("Cleric", "Life Domain", 5);
  H.startConcentration(c, "Bless");
  assert.deepEqual(H.endIncapacitatedEffects(c), ["Concentration on Bless"]);
  H.startConcentration(c, "Bless");
  H.shortRest(c);
  assert.equal(H.concentratingOn(c).name, "Bless", "a short rest");
  H.longRest(c);
  assert.equal(H.concentratingOn(c), null, "a long rest");
  const b = hero("Barbarian", "Path of the Berserker", 3);
  H.startConcentration(b, "Speak with Animals");
  const notes = H.startRage(b);
  assert.equal(H.concentratingOn(b), null);
  assert.ok(notes.includes("Concentration on Speak with Animals ends: you can't concentrate while raging"));
});

test("the save roll: War Caster's advantage and the Bladesong's INT count only for concentration", () => {
  const plain = hero("Wizard", "Bladesinging", 6);
  const conSave = H.computeSave(plain, "con").value;
  assert.deepEqual(H.concentrationSaveRoll(plain), { bonus: conSave, mode: "none", reason: "", adds: [] });
  H.startEffect(plain, "bladesong");
  assert.equal(H.concentrationSaveRoll(plain).bonus, conSave + 4, "INT 18");
  const caster = hero("Cleric", "Life Domain", 5, { feats: [{ name: "War Caster" }] });
  assert.equal(H.concentrationSaveRoll(caster).mode, "adv");
  assert.match(H.concentrationSaveRoll(caster).reason, /War Caster/);
  assert.equal(H.saveRollMode(caster, "con").mode, "none", "the plain CON save has no advantage");
});

test("smites: a 2014 smite takes over concentration and ends with it, a 2024 Searing Smite leaves it", () => {
  const c = hero("Paladin", "Oath of Devotion", 5, { spells: [{ name: "Searing Smite", level: 1, prepared: true }, { name: "Thunderous Smite", level: 1, prepared: true }] });
  H.startConcentration(c, "Bless");
  const slot = H.spellSlotsLeft(c)[0];
  assert.equal(armSmite(c, smiteSpellDef(c, "Searing Smite"), slot), "Concentration on Bless");
  assert.deepEqual(H.concentratingOn(c), { name: "Searing Smite", smite: true });
  H.endConcentration(c);
  assert.equal(c.smite, undefined, "losing concentration ends the smite");
  armSmite(c, smiteSpellDef(c, "Thunderous Smite"), slot);
  landSmite(c, false);
  assert.equal(H.concentratingOn(c), null, "Thunderous Smite ends on the hit");
  armSmite(c, smiteSpellDef(c, "Searing Smite"), slot);
  landSmite(c, false);
  assert.equal(H.concentratingOn(c).name, "Searing Smite", "it keeps burning");
  endSmite(c);
  assert.equal(H.concentratingOn(c), null, "ending the smite frees your concentration");

  const now = hero("Paladin", "Oath of Devotion", 5, { rules2024: true });
  H.startConcentration(now, "Bless");
  const r = castSmiteNow(now, smiteSpellDef(now, "Searing Smite"), H.spellSlotsLeft(now)[0], false);
  assert.equal(r.ended, "");
  assert.equal(H.concentratingOn(now).name, "Bless", "the 2024 Searing Smite isn't a concentration spell");
  const shine = castSmiteNow(now, smiteSpellDef(now, "Shining Smite"), H.spellSlotsLeft(now).find((s) => s.level >= 2), false);
  assert.equal(shine.ended, "Concentration on Bless");
});

test("older saves and imports: a broken value is dropped", () => {
  const c = newCharacter("Old");
  c.concentration = "Bless";
  assert.equal(ensureShape(c).concentration, undefined);
  const d = newCharacter("New");
  d.concentration = { name: "Bless" };
  assert.deepEqual(ensureShape(d).concentration, { name: "Bless" });
});

test("rolling the save: a failure ends it, a bonus that makes it after all brings it back", (t) => {
  const c = hero("Cleric", "Life Domain", 5, { rollLog: [] });
  state.characters = [c]; state.activeId = c.id;
  H.startConcentration(c, "Bless");
  const rand = Math.random;
  Math.random = () => 0; // a 1 on the d20
  try {
    withFakeDom(t, () => {
      rollConcentrationSave(c, 15);
      t.mock.timers.tick(5000);
    });
  } finally { Math.random = rand; }
  assert.equal(H.concentratingOn(c), null, "1 + 2 fails DC 15");
  assert.ok(c.rollLog.some((e) => e.label === "Concentration on Bless" && /^Ended: 3 against DC 15/.test(e.detail)));
  // With Lucky: the failure ends it, the luck point's 20 brings it back.
  const lucky = hero("Cleric", "Life Domain", 5, { rollLog: [], feats: [{ name: "Lucky" }] });
  state.characters = [lucky]; state.activeId = lucky.id;
  H.startConcentration(lucky, "Bless");
  try {
    withFakeDom(t, (byId, list) => {
      Math.random = () => 0;
      rollConcentrationSave(lucky, 15);
      t.mock.timers.tick(5000);
      assert.equal(H.concentratingOn(lucky), null, "failed first");
      Math.random = () => 0.999;
      list.find((el) => el.textContent === "Another d20 (Lucky, 1 point)").click();
      t.mock.timers.tick(5000);
    });
  } finally { Math.random = rand; }
  assert.equal(H.concentratingOn(lucky).name, "Bless", "kept after all");
  assert.ok(lucky.rollLog.some((e) => e.label === "Concentration on Bless" && /^Kept after all: 22 against DC 15/.test(e.detail)));
  // onTotal hears the total again when a follow-up adds to it.
  const totals = [];
  Math.random = () => 0;
  try {
    withFakeDom(t, (byId, list) => {
      performRoll(20, 1, 0, "none", "Test save", { followUp: () => ({ lead: "", options: [{ label: "+10 (Test)", use: () => ({ bonus: 10, log: "Test" }) }] }), onTotal: (n) => totals.push(n) });
      t.mock.timers.tick(5000);
      list.find((el) => el.textContent === "+10 (Test)").click();
    });
  } finally { Math.random = rand; }
  assert.deepEqual(totals, [1, 11]);
});
