/* The smite spells beside Divine Smite (2026-12-05): their numbers in both
   editions, which ones a character has ready, a 2014 smite cast before the
   attack and landed on the hit, a 2024 one cast after it, and the reminder
   a lasting one leaves on the weapon cards. */
import { test } from "node:test";
import assert from "node:assert/strict";
import * as H from "../js/core/helpers.js";
import { newCharacter, ensureShape } from "../js/core/character.js";
import { SMITE_SPELLS } from "../js/data/smites.js";
import { SPELL_DATA } from "../js/data/spells.js";
import { SPELL_DATA_2024 } from "../js/data/spells-2024.js";
import { SPELL_SCALING, SPELL_SCALING_2024 } from "../js/data/spell-scaling.js";
import { setSpellEdition } from "../js/core/spell-edition.js";
import * as S from "../js/core/smites.js";
import { smiteButtons } from "../js/render/panels/paladin.js";
import { smiteSpellChips, renderSmitesCard } from "../js/render/panels/smite-spells.js";
import { renderSpellsPanel } from "../js/render/panels/spells.js";
import { withFakeDom } from "./fake-dom.mjs";

function paladin(lv, extra = {}){
  const c = newCharacter("P");
  c.classes = [{ name: "Paladin", subclass: "Oath of the Watchers", level: lv }];
  c.abilities = { str: 16, dex: 10, con: 14, int: 8, wis: 12, cha: 18 };
  c.hp = { max: 10 * lv, current: 10 * lv, temp: 0 };
  Object.assign(c, extra);
  const out = ensureShape(c);
  const slots = H.computeSpellSlots(out.classes).slots;
  for(let i = 1; i <= 9; i++) out.spellcasting.slots[i].max = slots[i] || 0;
  return out;
}
const prepared = (...names) => names.map((name) => ({ name, level: 1, prepared: true }));
const names = (c) => S.characterSmiteSpells(c).map((d) => d.name);

test("the smite spells match the books: level, damage type, and which ones scale", () => {
  setSpellEdition("2014");
  for(const [name, d] of Object.entries(SMITE_SPELLS["2014"])){
    assert.ok(SPELL_DATA[name], name + " is a 2014 spell");
    assert.equal(SPELL_DATA[name].level, d.level, name);
    assert.equal(!!SPELL_SCALING[name], d.per > 0, name + " scales only with At Higher Levels");
    assert.equal(!!d.conc, !!SPELL_DATA[name].concentration, name + ": concentration");
    assert.ok(/[.]$/.test(d.after) && !/[;—–]/.test(d.after), name + ": a plain sentence");
  }
  for(const [name, d] of Object.entries(SMITE_SPELLS["2024"])){
    assert.ok(SPELL_DATA_2024[name], name + " is a 2024 spell");
    assert.equal(SPELL_DATA_2024[name].level, d.level, name);
    assert.equal(!!SPELL_SCALING_2024[name], d.per > 0, name + " scales only with Using a Higher-Level Spell Slot");
    assert.equal(!!d.conc, !!SPELL_DATA_2024[name].concentration, name + ": concentration");
    assert.ok(/[.]$/.test(d.after) && !/[;—–]/.test(d.after), name + ": a plain sentence");
  }
  assert.equal(SMITE_SPELLS["2024"]["Branding Smite"], undefined, "replaced by Shining Smite");
  assert.equal(SMITE_SPELLS["2014"]["Shining Smite"], undefined);
});

test("each smite follows its edition: 2024 when the character reads 2024 spells, Branding Smite stays 2014", () => {
  const old = paladin(5);
  assert.equal(S.smiteSpellDef(old, "Wrathful Smite").type, "psychic");
  assert.equal(S.smiteSpellDef(old, "Wrathful Smite").edition, "2014");
  assert.equal(S.smiteSpellDef(old, "Shining Smite").edition, "2024", "only in 2024");
  assert.equal(S.smiteSpellDef(old, "Divine Smite"), null, "Divine Smite has its own buttons");
  assert.equal(S.smiteSpellDef(old, "Fireball"), null);
  const now = paladin(5, { rules2024: true });
  assert.equal(S.smiteSpellDef(now, "Wrathful Smite").type, "necrotic");
  assert.equal(S.smiteSpellDef(now, "Wrathful Smite").edition, "2024");
  assert.equal(S.smiteSpellDef(now, "Branding Smite").edition, "2014");
});

test("ready smite spells: prepared ones, not the unprepared, plus a ranger's known ones", () => {
  const c = paladin(5);
  c.spells = prepared("Searing Smite", "Branding Smite", "Bless").concat([{ name: "Thunderous Smite", level: 1, prepared: false }]);
  assert.deepEqual(names(c), ["Searing Smite", "Branding Smite"]);
  const r = newCharacter("R");
  r.classes = [{ name: "Ranger", subclass: "", level: 5 }];
  r.spells = [{ name: "Searing Smite", level: 1 }];
  assert.deepEqual(names(ensureShape(r)), ["Searing Smite"], "a ranger knows it, no preparing");
});

test("dice: the slot's extra dice only where the spell scales, doubled on a critical hit", () => {
  const c = paladin(9);
  const d = (name) => S.smiteSpellDef(c, name);
  assert.deepEqual([1, 2, 3].map((l) => S.smiteSpellDice(d("Searing Smite"), l)), [1, 2, 3]);
  assert.deepEqual([1, 3].map((l) => S.smiteSpellDice(d("Thunderous Smite"), l)), [2, 2]);
  assert.equal(S.smiteSpellDice(d("Branding Smite"), 3, true), 6);
  assert.equal(S.smiteSpellDice(d("Blinding Smite"), 3, true), 6);
  assert.equal(S.smiteBurnDice(d("Searing Smite"), 3), 1, "the 2014 burn stays 1d6");
  assert.equal(S.smiteBurnDice(d("Thunderous Smite"), 1), 0);
  const now = paladin(9, { rules2024: true });
  assert.equal(S.smiteSpellDice(S.smiteSpellDef(now, "Thunderous Smite"), 3), 4);
  assert.equal(S.smiteBurnDice(S.smiteSpellDef(now, "Searing Smite"), 3), 3, "the 2024 burn grows with the slot");
  assert.equal(S.smiteSpellDice(S.smiteSpellDef(now, "Banishing Smite"), 5), 5);
});

test("slots: only the spell's level or higher, and which attacks it fits", () => {
  const c = paladin(5);
  const brand = S.smiteSpellDef(c, "Branding Smite");
  assert.deepEqual(S.smiteSpellSlots(c, brand).map((s) => s.level), [2]);
  assert.deepEqual(S.smiteSpellSlots(c, S.smiteSpellDef(c, "Searing Smite")).map((s) => s.level), [1, 2]);
  assert.ok(S.smiteFits(brand, true), "any weapon attack");
  assert.ok(!S.smiteFits(S.smiteSpellDef(c, "Searing Smite"), true), "a melee weapon attack only");
  assert.ok(S.smiteFits(S.smiteSpellDef(c, "Searing Smite"), false));
});

test("2014: cast before the attack, it waits for the hit, then lasts as a reminder until ended", () => {
  const c = paladin(5);
  const brand = S.smiteSpellDef(c, "Branding Smite");
  S.armSmite(c, brand, S.smiteSpellSlots(c, brand)[0]);
  assert.equal(c.spellcasting.slots[2].used, 1);
  assert.equal(S.armedSmite(c).def.name, "Branding Smite");
  const r = S.landSmite(c, true);
  assert.deepEqual([r.qty, r.die, r.type], [4, 6, "radiant"], "doubled on a critical hit");
  assert.equal(S.armedSmite(c), null, "it's spent");
  assert.ok(S.activeSmite(c).hit, "the glow stays");
  assert.equal(S.landSmite(c), null, "nothing to land twice");
  S.endSmite(c);
  assert.equal(S.activeSmite(c), null);
  // One that doesn't last ends with the hit.
  const thunder = S.smiteSpellDef(c, "Thunderous Smite");
  S.armSmite(c, thunder, S.smiteSpellSlots(c, thunder)[0]);
  assert.equal(S.landSmite(c).qty, 2);
  assert.equal(c.smite, undefined);
});

test("a new smite replaces the waiting one (concentration)", () => {
  const c = paladin(5);
  const sear = S.smiteSpellDef(c, "Searing Smite"), wrath = S.smiteSpellDef(c, "Wrathful Smite");
  S.armSmite(c, sear, S.smiteSpellSlots(c, sear)[0]);
  S.armSmite(c, wrath, S.smiteSpellSlots(c, wrath)[0]);
  assert.equal(S.armedSmite(c).def.name, "Wrathful Smite");
  assert.equal(c.spellcasting.slots[1].used, 2, "both slots spent");
});

test("2024: cast right after the hit, rolled at once, a lasting one leaves its reminder", () => {
  const c = paladin(5, { rules2024: true });
  const shine = S.smiteSpellDef(c, "Shining Smite");
  const r = S.castSmiteNow(c, shine, S.smiteSpellSlots(c, shine)[0], false);
  assert.deepEqual([r.qty, r.die], [2, 6]);
  assert.equal(c.spellcasting.slots[2].used, 1);
  assert.ok(S.activeSmite(c).hit && !S.armedSmite(c));
  const stagger = S.smiteSpellDef(c, "Thunderous Smite");
  assert.equal(S.castSmiteNow(c, stagger, S.smiteSpellSlots(c, stagger)[1], true).qty, 6, "2d6 +1d6 for a 2nd-level slot, doubled");
  assert.equal(S.activeSmite(c).def.name, "Shining Smite", "a smite that doesn't last leaves the reminder alone");
});

test("a rest ends a smite still waiting or lasting", () => {
  const c = paladin(5);
  const sear = S.smiteSpellDef(c, "Searing Smite");
  S.armSmite(c, sear, S.smiteSpellSlots(c, sear)[0]);
  H.shortRest(c);
  assert.equal(c.smite, undefined);
  S.armSmite(c, sear, S.smiteSpellSlots(c, sear)[0]);
  H.longRest(c);
  assert.equal(c.smite, undefined);
});

test("weapon cards: Divine Smite as before, plus a chip only while a smite spell waits or lasts", (t) => {
  const label = (b) => String(typeof b.innerHTML === "string" ? b.innerHTML : b.textContent).replace(/<[^>]*>/g, "");
  withFakeDom(t, () => {
    const c = paladin(5);
    c.spells = prepared("Searing Smite", "Branding Smite", "Wrathful Smite");
    assert.deepEqual(smiteButtons(c, "Longsword", true).map(label), ["Divine Smite"], "the smite spells don't change it");
    assert.deepEqual(smiteSpellChips(c, "Longsword", false), [], "nothing until one is cast");
    const sear = S.smiteSpellDef(c, "Searing Smite");
    S.armSmite(c, sear, S.smiteSpellSlots(c, sear)[0]);
    assert.deepEqual(smiteSpellChips(c, "Longsword", false).map(label), ["Searing Smite ready"]);
    assert.deepEqual(smiteSpellChips(c, "Longbow", true), [], "Searing Smite needs a melee hit");
    S.landSmite(c);
    assert.deepEqual(smiteSpellChips(c, "Longbow", true).map(label), ["Searing Smite: on target"]);
    const brand = S.smiteSpellDef(c, "Branding Smite");
    S.armSmite(c, brand, S.smiteSpellSlots(c, brand)[0]);
    assert.deepEqual(smiteSpellChips(c, "Longbow", true).map(label), ["Branding Smite ready"], "any weapon");
  });
});

test("the Spells tab's Smites card: only with smite spells ready, one row and Cast button each", (t) => {
  withFakeDom(t, (byId, made) => {
    const c = paladin(5);
    assert.equal(renderSmitesCard(c), null);
    c.spells = prepared("Searing Smite", "Thunderous Smite", "Branding Smite");
    const from = made.length;
    assert.ok(renderSmitesCard(c));
    const casts = made.slice(from).filter((el) => String(el.textContent) === "Cast");
    assert.equal(casts.length, 3);
  });
});

test("a ready smite is on the Smites card only, not again in Known spells (an unprepared one stays there)", (t) => {
  withFakeDom(t, (byId, made) => {
    const c = paladin(5);
    c.spells = prepared("Searing Smite", "Bless").concat([{ name: "Wrathful Smite", level: 1, prepared: false }]);
    const from = made.length;
    renderSpellsPanel(c);
    const names = made.slice(from).filter((el) => /inv-name-inline/.test(String(el.className))).map((el) => String(el.textContent));
    assert.equal(names.filter((n) => n === "Searing Smite").length, 1, "once, on the Smites card");
    assert.ok(names.includes("Bless"));
  });
});
