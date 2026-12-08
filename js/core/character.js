import { SKILLS } from "../data/abilities-skills.js";
import { FEATS_CATALOG } from "../data/feats.js";
import { uid, featureSpells, syncTashaAdditions } from "./helpers.js";
import { RACE_DATA } from "../data/race-data.js";
import { currentSpellSummary, currentSpellRange } from "../data/spells.js";
import { syncInfusions } from "./artificer.js";
import { syncPlans } from "./replicate.js";
import { syncClassPicks, migrateClassPicks, migrateRacePicks } from "./class-picks.js";
import { characterCompanions } from "./companions.js";
import { endWildShape } from "./druid.js";
import { wildShapeForm } from "../data/wild-shapes.js";
import { clearMarkers } from "./picture-store.js";

/* ---------------- Default character ---------------- */
export function newCharacter(name){
  var abilities = {str:10,dex:10,con:10,int:10,wis:10,cha:10};
  var skillProfs = {};
  SKILLS.forEach(function(s){ skillProfs[s[0]] = {prof:false, expertise:false}; });
  var saveProfs = {str:false,dex:false,con:false,int:false,wis:false,cha:false};
  var slots = {};
  for(var i=1;i<=9;i++) slots[i] = {max:0, used:0};
  return {
    id: uid(),
    name: name || "New Character",
    title: "",
    avatar: null,
    inspiration: 0,
    backdrop: null,
    backdropPalette: null,
    backdropTheme: true,
    race: "Human",
    background: "Acolyte",
    alignment: "Neutral Good",
    languages: ["Common"],
    racePicks: {profPicks: {}},
    classes: [{name:"Fighter", subclass:"", level:1}],
    xp: 0,
    levelHistory: [],
    newUnlocks: [],
    seenCompanions: [],
    abilities: abilities,
    saveProfs: saveProfs,
    skillProfs: skillProfs,
    hp: {max:10, current:10, temp:0},
    ac: 10,
    acMisc: 0,
    initiativeMisc: 0,
    speed: 30,
    hitDiceUsed: 0,
    deathSaves: {success:0, fail:0},
    rage: {active:false, used:0},
    effects: {},
    conditions: [],
    exhaustion: 0,
    resourcesUsed: {},
    infusions: {known:[], active:[]},
    spellcasting: {ability:"int", slots: slots, pact: null},
    spells: [],
    favSpells: [],
    feats: [],
    features: [],
    inventory: [],
    currency: {cp:0, sp:0, ep:0, gp:0, pp:0},
    notes: [],
    rollLog: []
  };
}

/* Appearance details (the Information tab's fold, the printed sheet's
   page 2): key and label. Kept as text on c.appearance. */
export var APPEARANCE_FIELDS = [["age", "Age"], ["height", "Height"], ["weight", "Weight"], ["eyes", "Eyes"], ["skin", "Skin"], ["hair", "Hair"]];

/* ---------------- Migration safety (older saves) ---------------- */
export function ensureShape(c){
  if(typeof c.title!=="string") c.title = "";
  if(c.avatar===undefined) c.avatar = null;
  // A picture marker that can't be read back (from a file): no picture.
  clearMarkers(c);
  // Appearance details (2026-11-20) exist once the player fills one in;
  // anything else in their place (a broken import) goes.
  if(c.appearance !== undefined && (!c.appearance || typeof c.appearance !== "object" || Array.isArray(c.appearance))) delete c.appearance;
  if(c.inspiration===undefined) c.inspiration = c.inspired ? 1 : 0;
  if(!Array.isArray(c.conditions)) c.conditions = [];
  if(c.exhaustion==null) c.exhaustion = 0;
  // A Wild Shape form that isn't on the list any more: back to their own shape.
  if(c.wildShape && !wildShapeForm(c.wildShape.form)) endWildShape(c);
  delete c.inspired;
  if(c.backdrop===undefined) c.backdrop = null;
  if(c.backdropPalette===undefined) c.backdropPalette = null;
  if(c.backdropTheme===undefined) c.backdropTheme = true;
  if(!Array.isArray(c.classes) || !c.classes.length) c.classes = [{name:"Fighter", subclass:"", level: c.level||1}];
  if(c.xp==null) c.xp = 0;
  if(!Array.isArray(c.levelHistory)) c.levelHistory = [];
  if(!Array.isArray(c.newUnlocks)) c.newUnlocks = [];
  if(!c.race) c.race = "Human";
  if(!c.background) c.background = "Acolyte";
  if(!c.alignment) c.alignment = "Neutral Good";
  if(typeof c.languages === "string"){
    c.languages = c.languages.split(",").map(function(s){ return s.trim(); }).filter(Boolean);
  }
  if(!Array.isArray(c.languages) || !c.languages.length) c.languages = ["Common"];
  if(!c.abilities) c.abilities = {str:10,dex:10,con:10,int:10,wis:10,cha:10};
  if(!c.skillProfs){
    c.skillProfs = {};
    SKILLS.forEach(function(s){ c.skillProfs[s[0]] = {prof:false, expertise:false}; });
  }
  // Expertise only counts with proficiency; an old save ticked it alone.
  Object.keys(c.skillProfs).forEach(function(sk){
    var e = c.skillProfs[sk];
    if(e && e.expertise && !e.prof) e.prof = true;
  });
  if(!c.saveProfs) c.saveProfs = {str:false,dex:false,con:false,int:false,wis:false,cha:false};
  if(!c.hp) c.hp = {max:10, current:10, temp:0};
  if(c.ac==null) c.ac = 10;
  if(c.acMisc==null) c.acMisc = 0;
  if(c.initiativeMisc==null) c.initiativeMisc = 0;
  if(c.speed==null) c.speed = 30;
  // Characters made before the wizard used the race's walking speed all
  // started at 30 ft (a dwarf should have 25). Once per character, a speed
  // that still matches that old default (30 plus speed gained on recorded
  // level-ups) moves to the race's speed; a speed changed by hand doesn't
  // match and is left alone, and so is one set back to 30 later.
  if(!c.raceSpeedChecked){
    var raceWalk = RACE_DATA[c.race] && RACE_DATA[c.race].speed && RACE_DATA[c.race].speed.walk;
    var gained = (c.levelHistory||[]).reduce(function(a, r){ return a + (Number(r.speedGain)||0); }, 0);
    if(raceWalk && raceWalk!==30 && Number(c.speed)===30 + gained) c.speed = raceWalk + gained;
    c.raceSpeedChecked = true;
  }
  if(c.hitDiceUsed==null) c.hitDiceUsed = 0;
  if(!c.deathSaves) c.deathSaves = {success:0, fail:0};
  if(!c.rage) c.rage = {active:false, used:0};
  if(!c.effects || typeof c.effects!=="object") c.effects = {};
  // What you're concentrating on (added 2026-12-07): {name, effect?, smite?}
  // or nothing. A save from before has none; anything else is dropped.
  if(c.concentration!==undefined && !(c.concentration && typeof c.concentration==="object" && typeof c.concentration.name==="string" && c.concentration.name)) delete c.concentration;
  // Portent (2026-12-08): no die is set aside for the next roll any more, so
  // one waiting from an older save goes back with the others. Dice marked
  // used are places in c.portent.
  if(c.portentReady!==undefined){
    if(Array.isArray(c.portent) && Number(c.portentReady) >= 1) c.portent.push(Number(c.portentReady));
    delete c.portentReady;
  }
  if(c.portent!==undefined && !(Array.isArray(c.portent) && c.portent.every(function(n){ return n===Math.floor(n) && n >= 1 && n <= 20; }))){ delete c.portent; delete c.portentUsed; }
  if(c.portentUsed!==undefined){
    var dice = c.portent || [];
    var marks = Array.isArray(c.portentUsed) ? c.portentUsed.filter(function(i, k, all){ return i===Math.floor(i) && i >= 0 && i < dice.length && all.indexOf(i)===k; }) : [];
    if(marks.length) c.portentUsed = marks; else delete c.portentUsed;
  }
  if(!c.resourcesUsed) c.resourcesUsed = {};
  if(!c.infusions) c.infusions = {known:[], active:[]};
  if(!Array.isArray(c.infusions.known)) c.infusions.known = [];
  if(!Array.isArray(c.infusions.active)) c.infusions.active = [];
  if(!c.spellcasting) c.spellcasting = {ability:"int", slots:{}};
  if(!c.spellcasting.slots) c.spellcasting.slots = {};
  if(c.spellcasting.pact===undefined) c.spellcasting.pact = null;
  for(var i=1;i<=9;i++){ if(!c.spellcasting.slots[i]) c.spellcasting.slots[i] = {max:0,used:0}; }
  if(!Array.isArray(c.spells)) c.spells = [];
  // Starred spells (Spells tab), by lowercased name.
  if(!Array.isArray(c.favSpells)) c.favSpells = [];
  if(!Array.isArray(c.feats)) c.feats = [];
  else {
    c.feats = c.feats.filter(Boolean).map(function(item){
      if(typeof item === "string"){
        var found = FEATS_CATALOG.find(function(f){ return f.name.toLowerCase()===item.toLowerCase(); });
        return {
          id: uid(),
          name: item,
          prerequisite: found ? found.prerequisite : "None",
          category: found ? found.category : "General",
          summary: found ? found.summary : "",
          description: found ? found.description : item,
          source: found ? "SRD" : "Custom"
        };
      }
      if(!item.id) item.id = uid();
      return item;
    });
  }
  if(!Array.isArray(c.features)) c.features = [];
  else {
    c.features = c.features.filter(Boolean).map(function(item){
      if(typeof item === "string"){
        var parts = item.split(":");
        var name = parts[0].trim();
        var text = parts.slice(1).join(":").trim();
        if(!text){ text = name; name = "Custom Feature"; }
        return {
          id: uid(),
          name: name,
          source: "Custom",
          text: text,
          isPassive: true
        };
      }
      if(!item.id) item.id = uid();
      return item;
    });
  }
  if(!Array.isArray(c.inventory)) c.inventory = [];
  else {
    c.inventory = c.inventory.filter(function(item){ return item && typeof item==="object"; });
    c.inventory.forEach(function(item){
      if(!item.type) item.type = "gear";
      if(!item.id) item.id = uid();
    });
  }
  if(!c.currency) c.currency = {cp:0,sp:0,ep:0,gp:0,pp:0};
  if(!Array.isArray(c.notes)) c.notes = [];
  if(!Array.isArray(c.rollLog)) c.rollLog = [];
  // Infusion bonuses saved before they followed the artificer's level.
  syncInfusions(c);
  syncPlans(c); // the 2024 artificer's made items, if the class changed
  // The creation wizard used to copy a domain's spells and bonus cantrip
  // into the spell list, though the Spells tab already lists them from
  // the features. Once per character, copies still carrying the
  // wizard's own note are dropped; one the player edited keeps its note
  // changes and stays.
  if(!c.grantedSpellsChecked){
    var autoNote = /^(Domain spell: always prepared, doesn't count against your prepared spells\.|Bonus cantrip from your .+\.)$/;
    var granted = featureSpells(c).filter(function(fs){ return fs.kind!=="expanded"; }).map(function(fs){ return fs.name; });
    c.spells = c.spells.filter(function(sp){ return !(autoNote.test(sp.notes||"") && granted.indexOf(sp.name)!==-1); });
    c.grantedSpellsChecked = true;
  }
  // A spell keeps its own copy of the catalog summary and range. One that
  // still reads the old catalog text gets the corrected text (see
  // SPELL_OLD_SUMMARIES and SPELL_OLD_RANGES).
  c.spells.forEach(function(sp){
    if(!sp || sp.homebrewId) return;
    if(typeof sp.summary==="string") sp.summary = currentSpellSummary(sp.name, sp.summary);
    if(typeof sp.range==="string") sp.range = currentSpellRange(sp.name, sp.range);
  });
  // Skills and languages a feature gives outright (a Mercy monk's Insight
  // and Medicine) go on the sheet; ones with a choice wait on the
  // Features tab's Feature choices card.
  migrateClassPicks(c); // a ranger's older "Favored Enemy: Beasts" custom feature
  // The race's skills, weapons and tools (an elf's Perception, a dwarf's
  // weapons) go on the same way; older characters' race picks are moved
  // over first.
  migrateRacePicks(c);
  syncTashaAdditions(c); // Tasha's Steady Aim for a rogue 3 using it
  syncClassPicks(c);
  // Companions an older save already had aren't news; only ones gained
  // from now on get the Companions tab's NEW dot.
  if(!Array.isArray(c.seenCompanions)) c.seenCompanions = characterCompanions(c).map(function(x){ return x.def.id; });
  return c;
}
