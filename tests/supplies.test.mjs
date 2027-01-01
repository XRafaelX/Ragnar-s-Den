/* "Track supplies and tools" in the creation wizard (js/core/supplies.js).
   Off by default: no packs, background gear or tool items, and no tool
   pickers (their picks are filled with the first option). Weapons,
   armor, ammunition, a spellcasting focus and coins always come along. */
import { test } from "node:test";
import assert from "node:assert/strict";
import * as H from "../js/core/helpers.js";
import * as CP from "../js/core/class-picks.js";
import * as W from "../js/wizard/wizard-core.js";
import { labelWithout, keptWithoutSupplies, loadTrackSupplies, saveTrackSupplies, toolOnlyPicks } from "../js/core/supplies.js";
import { CLASSES_INFO, TOOL_GROUPS } from "../js/data/classes.js";
import { BACKGROUND_INFO } from "../js/data/backgrounds.js";
import * as K from "../js/core/background-gear.js";
import { featProficiencies } from "../js/core/feat-picks.js";
import { TRINKET_TABLES } from "../js/data/trinkets.js";
import { state } from "../js/core/state.js";
import { withFakeDom } from "./fake-dom.mjs";

function startWizard(choices){
  W.openWizard();
  const rc = Object.assign({ abilities: [], preset: "", profPicks: {}, feat: "", featPicks: null }, choices.raceChoices);
  Object.assign(W.wizardState, {
    name: "Supplies test", classId: "Fighter", race: "Human", background: "Criminal", alignment: "Neutral",
    abilityMethod: "pointbuy", abilities: { str: 15, dex: 14, con: 13, int: 8, wis: 12, cha: 10 }, skillChoices: ["Athletics", "Perception"],
    classChoices: { fightingStyle: "Defense" }, equipment: { 0: "chain", 1: "weapon_shield", 2: "crossbow", 3: "explorer" }, languageChoices: ["Elvish"]
  }, choices, { raceChoices: rc });
}
const inWizard = (t, choices, fn) => { let out; withFakeDom(t, () => { startWizard(choices); out = fn(); }); return out; };
const create = (t, choices) => inWizard(t, choices, () => { W.finishWizard(); return state.characters[state.characters.length - 1]; });
const names = (c) => c.inventory.map((i) => i.name);

test("supplies: off by default, and the last choice is remembered", (t) => {
  localStorage.removeItem("ragnarsDen.trackSupplies.v1");
  assert.equal(inWizard(t, {}, () => W.wizardState.trackSupplies), false);
  saveTrackSupplies(true);
  assert.equal(loadTrackSupplies(), true);
  assert.equal(inWizard(t, {}, () => W.wizardState.trackSupplies), true);
  saveTrackSupplies(false);
  assert.equal(loadTrackSupplies(), false);
});

test("supplies: what stays without them", () => {
  assert.ok(keptWithoutSupplies({ name: "Longsword", type: "weapon" }));
  assert.ok(keptWithoutSupplies({ name: "Chain Mail", type: "armor" }));
  assert.ok(keptWithoutSupplies({ name: "Arrows", notes: "ammunition" }));
  assert.ok(keptWithoutSupplies({ name: "Holy Symbol" }) && keptWithoutSupplies({ name: "Arcane Focus (crystal)" }) && keptWithoutSupplies({ name: "Spellbook" }));
  assert.ok(keptWithoutSupplies({ name: "Component Pouch" }) && keptWithoutSupplies({ name: "Druidic Focus" }));
  assert.ok(!keptWithoutSupplies({ name: "Explorer's Pack" }) && !keptWithoutSupplies({ name: "Clothes, Common" }) && !keptWithoutSupplies({ name: "Herbalism Kit" }));
  assert.ok(!keptWithoutSupplies({ name: "Thieves' Tools" }, "Rogue"), "a rogue's tools are a supply");
  assert.ok(keptWithoutSupplies({ name: "Thieves' Tools" }, "Artificer"), "an artificer casts through them");
  assert.ok(keptWithoutSupplies({ name: "Lute" }, "Bard") && keptWithoutSupplies({ name: "Musical Instrument" }, "Bard"), "a bard's focus");
});

test("supplies: an option's label drops what isn't given", () => {
  assert.equal(labelWithout("Chain mail, greatsword, flail, 8 javelins, Dungeoneer's Pack and 4 gp", ["Dungeoneer's Pack"]),
    "Chain mail, greatsword, flail, 8 javelins and 4 gp");
  assert.equal(labelWithout("Studded leather, scimitar, shortsword, longbow, 20 arrows, quiver, Dungeoneer's Pack and 11 gp", ["Dungeoneer's Pack"]),
    "Studded leather, scimitar, shortsword, longbow, 20 arrows and 11 gp", "the quiver goes with it");
  assert.equal(labelWithout("Leather armor, sickle, 2 daggers, arcane focus (orb), book (occult lore), Scholar's Pack and 15 gp", ["Book (occult lore)", "Scholar's Pack"]),
    "Leather armor, sickle, 2 daggers, arcane focus (orb) and 15 gp");
  assert.equal(labelWithout("Spear, 5 daggers, your tool, Explorer's Pack and 11 gp", ["Explorer's Pack", "your tool"]), "Spear, 5 daggers and 11 gp");
  assert.equal(labelWithout("Greataxe", []), "Greataxe");
});

test("supplies off: a fighter's pack choice isn't asked or given, the rest is", (t) => {
  const groups = CLASSES_INFO.Fighter.equipment.choiceGroups;
  assert.deepEqual(inWizard(t, {}, () => groups.map((g) => W.wizardShowsGearGroup(g))), [true, true, true, false]);
  assert.equal(inWizard(t, { equipment: { 0: "chain", 1: "weapon_shield", 2: "crossbow" } }, () => W.validateStep("equipment")), null, "no pack to pick");
  const c = create(t, {});
  assert.ok(!names(c).includes("Explorer's Pack"));
  assert.ok(["Chain Mail", "Longsword", "Shield", "Light Crossbow", "Crossbow Bolts"].every((n) => names(c).includes(n)), names(c).join(", "));
  const on = create(t, { trackSupplies: true });
  assert.ok(names(on).includes("Explorer's Pack"));
  assert.equal(inWizard(t, { trackSupplies: true, equipment: { 0: "chain", 1: "weapon_shield", 2: "crossbow" } }, () => W.validateStep("equipment")),
    "Make a choice for each equipment option.");
});

test("supplies off: a 2024 fighter keeps the gear and coins of option A without the pack", (t) => {
  const c = create(t, { class2024: true, classChoices: {}, equipment: { 0: "a" } });
  assert.ok(!names(c).includes("Dungeoneer's Pack"));
  assert.ok(["Chain Mail", "Greatsword", "Flail", "Javelin"].every((n) => names(c).includes(n)), names(c).join(", "));
});

test("supplies off: a Criminal keeps the coins, gets a gaming set without being asked, and no crowbar", (t) => {
  assert.equal(inWizard(t, {}, () => W.validateStep("skills")), null, "the gaming set isn't asked");
  const c = create(t, {});
  const tools = CP.backgroundProficiencies(c).tools;
  assert.equal(tools[0], "Thieves' tools");
  assert.equal(tools.length, 2, "and a gaming set, picked for them");
  assert.ok(!CP.pendingClassPicks(c).length, "nothing left to pick");
  assert.ok(!names(c).includes("Crowbar") && !names(c).some((n) => /clothes/i.test(n)));
  assert.equal(c.currency.gp, 15);
  const on = create(t, { trackSupplies: true, bgPicks: { "bg:Criminal:pick": [["Dice set"]] } });
  assert.ok(names(on).includes("Crowbar"));
  assert.equal(on.currency.gp, 15);
});

test("supplies off: an Urban Bounty Hunter's two tools are of different kinds, so the Skills step goes on", (t) => {
  const hunter = { background: "Urban Bounty Hunter", bgSkillChoices: ["Persuasion", "Stealth"] };
  assert.equal(inWizard(t, hunter, () => W.validateStep("skills")), null, "nothing hidden stops the step");
  const c = create(t, hunter);
  assert.deepEqual(CP.backgroundProficiencies(c).tools, [TOOL_GROUPS["Gaming sets"][0], TOOL_GROUPS["Musical instruments"][0]]);
  assert.ok(!CP.pendingClassPicks(c).length, "nothing left to pick");
});

test("supplies off: no background, for any class, is stopped by a tool pick that isn't on the screen", (t) => {
  const stuck = inWizard(t, {}, () => {
    const out = [];
    Object.keys(CLASSES_INFO).forEach((classId) => Object.keys(BACKGROUND_INFO).forEach((background) => {
      Object.assign(W.wizardState, { classId, background: "", classChoices: {}, bgPicks: {}, overlapPicks: {} });
      W.validateStep("class");
      W.wizardState.background = background;
      W.fillHiddenToolPicks();
      W.wizardBackgroundPickGrants().filter((g) => !W.wizardShowsPicks(g)).forEach((g) => {
        const why = CP.classPicksProblem(g, W.wizardBgSlots(g.key), W.wizardBgPickContext(g));
        if(why) out.push(classId + ": " + why);
      });
    }));
    return out;
  });
  assert.deepEqual(stuck, []);
});

test("supplies off: a background's weapon and holy symbol still come along", (t) => {
  const sailor = create(t, { background: "Sailor" });
  assert.ok(names(sailor).includes("Club"), "the belaying pin");
  assert.ok(!names(sailor).some((n) => /rope/i.test(n)));
  const acolyte = create(t, { background: "Acolyte" });
  assert.ok(names(acolyte).some((n) => /^Holy Symbol/.test(n)));
  assert.ok(!names(acolyte).includes("Vestments"));
});

/* ---- Background kits with the supplies left out ---- */
const keepFor = (classId) => (item) => keptWithoutSupplies(item, classId);

test("supplies off: a Gladiator chooses a trident or a net, a Rifle Corps a musket or a pistol", (t) => {
  const ask = (bg, classId) => K.kitSlots(bg, {}, "", keepFor(classId || "Fighter")).filter((s) => s.weapons);
  assert.deepEqual(ask("Gladiator").map((s) => [s.label, s.options.map((o) => o.label)]), [["Weapon", ["Trident", "Net"]]]);
  assert.deepEqual(ask("Whitestone Rifle Corps").map((s) => [s.label, s.options.map((o) => o.label)]), [["Musket or pistol", ["Musket", "Pistol"]]]);
  assert.deepEqual(ask("Gladiator", "Bard")[0].options.map((o) => o.label), ["Musical instrument", "Trident", "Net"], "a bard casts through the instrument");
  assert.ok(names(create(t, { background: "Gladiator" })).includes("Trident"), "a weapon without touching the picker");
  const key = ask("Gladiator")[0].key;
  assert.ok(names(create(t, { background: "Gladiator", bgGear: { [key]: "2" } })).includes("Net"));
  // (An instrument picked while supplies were tracked gives way to a weapon.)
  assert.ok(names(create(t, { background: "Gladiator", bgGear: { [key]: "0" } })).includes("Trident"));
  assert.ok(names(create(t, { background: "Whitestone Rifle Corps", bgGear: { [ask("Whitestone Rifle Corps")[0].key]: "1" } })).includes("Pistol"));
});

test("supplies off: a choice with no weapon to choose between isn't asked", () => {
  const asked = Object.keys(BACKGROUND_INFO).filter((bg) => K.kitSlots(bg, {}, "", keepFor("Fighter")).some((s) => s.weapons));
  assert.deepEqual(asked.sort(), ["Gladiator", "Whitestone Rifle Corps"]);
  assert.ok(K.kitItems("Soldier", {}, {}, null, keepFor("Fighter")).items.some((i) => i.name === "Dagger"), "a Soldier's trophy is the dagger");
});

test("supplies off: a 2024 background says what is left of its equipment, and gives the gold when that is only coins", (t) => {
  assert.equal(K.keptKitLabel("Guard (2024)", {}, {}, keepFor("Fighter")), "Spear, light crossbow, 20 bolts and 12 gp");
  assert.equal(K.keptKitLabel("Criminal (2024)", {}, {}, keepFor("Fighter")), "2 daggers and 16 gp");
  for(const bg of ["Artisan", "Charlatan", "Entertainer", "Merchant", "Noble", "Scribe"].map((b) => b + " (2024)")){
    assert.deepEqual(K.kitSlots(bg, {}, "", keepFor("Fighter")), [], bg + ": nothing to ask");
    assert.deepEqual(K.kitItems(bg, {}, {}, null, keepFor("Fighter")), { items: [], coins: { gp: 50 }, notes: [] }, bg);
  }
  assert.equal(create(t, { background: "Noble (2024)" }).currency.gp, 50);
  assert.equal(create(t, { background: "Guard (2024)" }).currency.gp, 12, "one with weapons starts on them");
  assert.equal(create(t, { background: "Guard (2024)", bgGear: { gold: "gold" } }).currency.gp, 50);
  assert.equal(K.kitSlots("Entertainer (2024)", {}, "", keepFor("Bard"))[0].key, "gold", "a bard's instrument is worth the question");
  assert.deepEqual(K.kitItems("Noble (2024)", {}, {}).coins, { gp: 29 }, "the whole kit while supplies are tracked");
});

test("supplies off: no trinket is taken for a focus, whatever its text says", () => {
  const all = Object.values(TRINKET_TABLES).flatMap((x) => x.entries);
  assert.ok(all.some((e) => /holy symbol/i.test(e)), "some mention one");
  for(const bg of ["Haunted One", "Investigator (Ravenloft)", "Feylost"]) for(let d = 0; d < 1; d += 0.01){
    const got = K.kitItems(bg, {}, {}, () => d, keepFor("Cleric")).items.map((i) => i.name);
    assert.ok(!got.some((n) => all.includes(n)), bg + ": " + got.join(", "));
  }
});

/* ---- A feat with tools of its own ---- */
const musician = (tools) => ({ background: "Entertainer (2024)", bgFeat: { background: "Entertainer (2024)", name: "Musician", picks: { ability: "", skills: [], expertise: [], weapons: [], spells: [], options: [], tools, languages: [] } } });

test("a feat and a background never take the same tool", (t) => {
  const taken = TOOL_GROUPS["Musical instruments"].slice(0, 3);
  // Off: the hidden pick makes way for the feat's.
  const c = create(t, musician(taken));
  const mine = CP.backgroundProficiencies(c).tools;
  assert.equal(mine.length, 1);
  assert.ok(!taken.includes(mine[0]), mine[0] + " isn't one of the feat's");
  assert.deepEqual(featProficiencies(c).tools.map((x) => x.name), taken);
  assert.ok(!CP.pendingClassPicks(c).some((g) => /Background/.test(g.source)), "nothing left for the sheet to ask");
  const off = inWizard(t, musician(taken), () => { W.fillHiddenToolPicks(); return W.validateStep("bgFeat"); });
  assert.equal(off, null, "a pick the player can't see doesn't block the feat's");
  // On: the feat can't take the instrument picked on the Skills step.
  const picks = { trackSupplies: true, bgPicks: { "bg:Entertainer (2024):pick": [[taken[0]]] } };
  assert.equal(inWizard(t, Object.assign(musician(taken), picks), () => W.validateStep("bgFeat")),
    "You're already proficient with " + taken[0].toLowerCase() + ". Pick another tool for Musician.");
  assert.equal(inWizard(t, Object.assign(musician(TOOL_GROUPS["Musical instruments"].slice(1, 4)), picks), () => W.validateStep("bgFeat")), null);
});

test("a tool Skilled picks: not one the background gives, and a hidden one makes way", (t) => {
  const skilled = (tool) => ({ race: "Variant Human", background: "Criminal", raceChoices: { abilities: ["str", "dex"], feat: "Skilled", featPicks: { skills: [tool, "Arcana", "Nature"] } } });
  assert.match(inWizard(t, skilled("Thieves' tools"), () => W.validateStep("featPicks")), /already proficient with thieves' tools/);
  const hidden = TOOL_GROUPS["Gaming sets"][0];
  assert.equal(inWizard(t, skilled(hidden), () => { W.fillHiddenToolPicks(); return W.validateStep("featPicks"); }), null);
  assert.deepEqual(CP.backgroundProficiencies(create(t, skilled(hidden))).tools, ["Thieves' tools", TOOL_GROUPS["Gaming sets"][1]]);
});

/* ---- A feat that gives a tool picked on the Skills step ---- */
const folkHero = (tool, feat) => ({ race: "Variant Human", background: "Folk Hero", trackSupplies: true, bgPicks: { "bg:Folk Hero:pick": [[tool]] },
  raceChoices: { abilities: ["con", "wis"], feat, featPicks: { ability: "con", skills: [] } } });
const COOK = "Cook's utensils";

test("Chef after picking cook's utensils: the Feat step asks for another tool, and the sheet has nothing left to ask", (t) => {
  inWizard(t, folkHero(COOK, "Chef"), () => {
    const pick = () => W.wizardState.bgPicks["bg:Folk Hero:pick"][0];
    assert.equal(W.validateStep("feat"), "Choose a tool for Folk Hero.");
    const [redo] = W.wizardFeatRedo();
    assert.equal(redo.tool, COOK);
    assert.equal(CP.slotOptions(redo.grant.def, redo.slots, 0, redo.ctx).find((o) => o.value === COOK).reason, "known", "not the same one again");
    redo.slots[0] = ["Smith's tools"];
    assert.equal(W.validateStep("feat"), null);
    assert.equal(W.wizardFeatRedo().length, 1, "the picker stays, to change it");
    W.finishWizard();
    const c = state.characters[state.characters.length - 1];
    assert.ok(CP.backgroundProficiencies(c).tools.includes("Smith's tools"));
    assert.deepEqual(featProficiencies(c).tools.map((x) => x.name), [COOK]);
    assert.ok(!CP.pendingClassPicks(c).some((g) => /Background/.test(g.source)));
    assert.deepEqual(pick(), ["Smith's tools"]);
  });
});

test("changing the feat gives the tool back, unless another was picked in its place", (t) => {
  const back = (replace) => inWizard(t, folkHero(COOK, "Chef"), () => {
    const [redo] = W.wizardFeatRedo();
    if(replace) redo.slots[0] = [replace];
    W.giveBackFeatTools();
    W.wizardState.raceChoices.feat = "Alert";
    assert.equal(W.validateStep("feat"), null);
    assert.deepEqual(W.wizardFeatRedo(), []);
    return W.wizardState.bgPicks["bg:Folk Hero:pick"][0];
  });
  assert.deepEqual(back(""), [COOK]);
  assert.deepEqual(back("Smith's tools"), ["Smith's tools"]);
});

test("a tool picked in place of one given twice gives way to Poisoner too", (t) => {
  const choices = { race: "Variant Human", classId: "Rogue", classChoices: {}, background: "Urchin", trackSupplies: true,
    overlapPicks: { "overlap:tools": [["Poisoner's kit"]] }, raceChoices: { abilities: ["dex", "con"], feat: "Poisoner", featPicks: { skills: [] } } };
  inWizard(t, choices, () => {
    assert.match(W.validateStep("feat"), /^Choose /);
    assert.equal(W.wizardFeatRedo()[0].tool, "Poisoner's kit");
    W.wizardFeatRedo()[0].slots[0] = ["Herbalism kit"];
    assert.equal(W.validateStep("feat"), null);
  });
});

test("no question when the feat's tool wasn't picked, or while supplies aren't tracked", (t) => {
  assert.deepEqual(inWizard(t, folkHero("Smith's tools", "Chef"), () => [W.validateStep("feat"), W.wizardFeatRedo().length]), [null, 0]);
  const off = Object.assign(folkHero(COOK, "Chef"), { trackSupplies: false });
  assert.deepEqual(inWizard(t, off, () => [W.validateStep("feat"), W.wizardFeatRedo().length]), [null, 0]);
  const tools = CP.backgroundProficiencies(create(t, off)).tools;
  assert.ok(tools.length === 2 && !tools.includes(COOK), "another one filled in: " + tools.join(", "));
});

/* ---- Turning the switch on partway ---- */
test("turning the switch on takes the automatic tools out again and keeps the player's own", (t) => {
  inWizard(t, { classId: "Bard", classChoices: {}, skillChoices: ["Acrobatics", "Arcana", "History"] }, () => {
    W.validateStep("skills");
    const bg = () => W.wizardState.bgPicks["bg:Criminal:pick"][0], own = () => W.wizardState.classChoices.profPicks.starting[0];
    assert.equal(bg().length, 1);
    assert.equal(own().length, 3);
    W.setWizardSupplies(true);
    assert.equal(loadTrackSupplies(), true, "remembered");
    assert.deepEqual([bg(), own()], [[], []]);
    assert.match(W.validateStep("skills"), /^Choose a gaming set for Criminal\.$/, "asked now");
    // Picks made with it on survive it going off and on again.
    bg().push("Dragonchess set"); own().push("Lute");
    W.setWizardSupplies(false);
    W.validateStep("skills");
    assert.equal(own().length, 3, "the rest filled in");
    W.setWizardSupplies(true);
    assert.deepEqual([bg(), own()], [["Dragonchess set"], ["Lute"]]);
  });
  saveTrackSupplies(false);
});

test("supplies off: a hill dwarf's tool is picked without the Race Traits step", (t) => {
  assert.equal(inWizard(t, { race: "Hill Dwarf" }, () => W.isStepApplicable("raceChoices")), false);
  assert.equal(inWizard(t, { race: "Hill Dwarf", trackSupplies: true }, () => W.isStepApplicable("raceChoices")), true);
  const c = create(t, { race: "Hill Dwarf" });
  assert.deepEqual(CP.raceProficiencies(c).tools, ["Smith's tools"]);
});

test("supplies off: a warforged is still asked its skill, not its tool", (t) => {
  const grant = inWizard(t, { race: "Warforged" }, () => W.wizardRacePickGrants().find((g) => g.name === "Specialized Design"));
  assert.ok(!toolOnlyPicks(grant.def));
  const choices = { race: "Warforged", raceChoices: { abilities: ["str"], profPicks: { "race:Specialized Design:pick": [["Arcana"]] } } };
  assert.equal(inWizard(t, choices, () => W.validateStep("raceChoices")), null);
  const c = create(t, choices);
  assert.equal(c.skillProfs.Arcana.prof, true);
  assert.equal(CP.raceProficiencies(c).tools.length, 1);
});

test("supplies off: a bard's three instruments are picked, and the lute stays as the focus", (t) => {
  const bard = { classId: "Bard", classChoices: {}, skillChoices: ["Acrobatics", "Arcana", "History"], equipment: { 0: "rapier", 1: "diplomat", 2: "lute" } };
  assert.equal(inWizard(t, bard, () => W.isStepApplicable("choices")), false);
  const c = create(t, bard);
  assert.equal(H.classProficiencies(c, 0).tools.length, 3);
  assert.ok(names(c).includes("Lute"));
  assert.ok(!names(c).includes("Diplomat's Pack"));
});

test("supplies off: a rogue keeps the thieves' tools proficiency, not the item; an artificer keeps the item", (t) => {
  const rogue = create(t, { classId: "Rogue", classChoices: {}, skillChoices: ["Stealth", "Acrobatics", "Perception", "Insight"], equipment: {} });
  assert.ok(!names(rogue).includes("Thieves' Tools"));
  assert.ok(H.classProficiencies(rogue, 0).tools.includes("Thieves' tools"));
  const artificer = create(t, { classId: "Artificer", classChoices: {}, skillChoices: ["Arcana", "History"], equipment: {} });
  assert.ok(names(artificer).includes("Thieves' Tools"));
  assert.ok(!names(artificer).includes("Dungeoneer's Pack"));
});
