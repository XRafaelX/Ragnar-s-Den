import { state, save } from "../core/state.js";
import { openCatalogPicker, showCatalogCustomView, refreshCatalog } from "../ui/catalog-picker.js";
import { WEAPON_GROUPS, WEAPON_DATA, weaponCatalogFor } from "../data/weapons.js";
import { ARMOR_GROUPS, ARMOR_DATA, armorAcText } from "../data/armor.js";
import { GEAR_GROUPS, GEAR_DATA } from "../data/gear.js";
import { MAGIC_ITEM_GROUPS, MAGIC_ITEM_DATA } from "../data/magic-items.js";
import { openBottomSheet } from "../ui/bottom-sheet.js";
import { isProficientWithWeapon, tryEquip, escapeHtml } from "../core/helpers.js";
import { getCustomItem, saveCustomItem, deleteCustomItem, itemNameProblem, charactersWithItem, weaponAbility, armorNote } from "../core/custom-items.js";
import { facts, textField, homebrewShell, numberField, pickerField, previewCard } from "../ui/homebrew-form.js";
import { themedPicker } from "../ui/themed-picker.js";
import { renderAll } from "./sheet.js";
import { openWizard } from "../wizard/wizard-core.js";
import { confirmDialog } from "../ui/confirm-modal.js";
import { chooseCharacter } from "../ui/character-picker.js";
import { showActionToast } from "../ui/toast.js";
import { playAdd, playDelete } from "../ui/sound.js";

/* ---------------- Kayn's Armory ----------------
   The weapon, armor and gear catalogue. From the sidebar it's a
   standalone page (every add asks which character it goes to, then
   confirms with a toast); from a sheet's Add Weapon / Add Armor / Add
   item it opens on that one list for that character, and a tap adds the
   item straight away. Gear (adventuring gear, packs, tools: js/data/gear.js)
   and magic items (js/data/magic-items.js, also behind the sheet's
   Add item and Add magic item, and its magic weapons behind Add Weapon) are plain lists with no homebrew form: the sheet's "Custom
   item" makes anything that isn't on them.
   The + makes a custom (homebrew) weapon or armor, the same way the
   Compendium makes custom subclasses, feats and so on: a form with a live
   preview, saved in this browser (core/custom-items.js) and listed under
   "Homebrew" for every character. Homebrew rows carry Edit / Delete. */

var ARMOR_CATEGORY_LABEL = {light:"Light", medium:"Medium", heavy:"Heavy", shield:"Shield"};
var DAMAGE_TYPES = ["Slashing","Piercing","Bludgeoning","Acid","Cold","Fire","Force","Lightning","Necrotic","Poison","Psychic","Radiant","Thunder"];
var WEAPON_PROPS = ["Finesse","Light","Heavy","Two-handed","Reach","Thrown","Versatile","Ammunition","Loading"];

var target = null;                        // the character, when opened from a sheet
var editing = {weapon:null, armor:null};  // id for the next form build to edit

function targetName(){ return target && target.name || "this character"; }

/* ---- Adding to a character ---- */
export function addCatalogWeapon(c, name, d){
  var item = {
    name: name, type:"weapon", qty:1, equipped:false, notes: d.properties||"",
    damageDice: d.damageDice||"", damageType: d.damageType||"", ability: d.finesse ? "finesse" : (d.ranged ? "dex" : "str"),
    proficient: isProficientWithWeapon(c, name, d.category), magicBonus: 0
  };
  if(d.custom) item.homebrewId = d.id; // stays linked to the Armory entry
  if(d.firearmSet) item.firearmSet = d.firearmSet; // the Gunslinger class's own guns
  c.inventory.push(item);
  // Ready it if there's a free hand; otherwise it goes in the pack.
  tryEquip(c, item);
  save();
  playAdd();
}

export function addCatalogArmor(c, name, d){
  var item = {
    name: name, type:"armor", qty:1, equipped:false,
    category: d.category||"light", baseAC: d.baseAC!=null?d.baseAC:10, magicBonus:0,
    notes: armorNote(d)
  };
  if(d.custom) item.homebrewId = d.id;
  c.inventory.push(item);
  save();
  playAdd();
}

/* Gear stacks: another purchase of something already carried (20 more
   arrows, a second torch) raises its quantity instead of adding a row. */
export function addCatalogGear(c, name, d){
  var n = d.qty || 1;
  var have = (c.inventory||[]).find(function(i){ return i.type!=="weapon" && i.type!=="armor" && (i.name||"").toLowerCase()===name.toLowerCase(); });
  if(have) have.qty = (Number(have.qty)||0) + n;
  else c.inventory.push({name: name, type:"gear", qty: n, equipped:false, notes: d.notes||"", weight: d.weight ? d.weight / n : 0});
  save();
  playAdd();
}

/* The weapons or armor a magic item of a kind can be ("any sword"), by
   catalog name, homebrew left out. */
var SWORDS = ["Double-Bladed Scimitar","Greatsword","Khopesh","Longsword","Rapier","Scimitar","Shortsword","Two-Handed Khopesh"];
var AXES = ["Battleaxe","Greataxe","Handaxe"];
export function magicItemBases(d){
  if(d.weaponAny){
    var all = Object.keys(WEAPON_DATA).filter(function(n){ var w = WEAPON_DATA[n]; return !w.custom && (w.category==="simple" || w.category==="martial"); });
    var props = function(n){ return (WEAPON_DATA[n].properties || "").toLowerCase(); };
    var pick = {any: all, sword: SWORDS, axe: AXES, axeOrSword: AXES.concat(SWORDS),
      slashingSword: SWORDS.filter(function(n){ return WEAPON_DATA[n].damageType==="Slashing"; }),
      // (The 2024 artificer's Repeating Shot and Returning Weapon.)
      ammo: all.filter(function(n){ return /ammunition/.test(props(n)); }),
      thrown: all.filter(function(n){ return /thrown/.test(props(n)); }),
      // (Any bow: a shortbow or a longbow. A crossbow isn't a bow.)
      bow: all.filter(function(n){ return /bow$/i.test(n) && !/crossbow/i.test(n); })}[d.weaponAny] || [];
    return pick.filter(function(n){ return WEAPON_DATA[n]; }).sort();
  }
  if(d.armorAny){
    return Object.keys(ARMOR_DATA).filter(function(n){
      var a = ARMOR_DATA[n];
      if(a.custom || a.category==="shield") return false;
      if(d.armorAny==="any") return true;
      return (a.category==="medium" || a.category==="heavy") && !(d.armorAny==="mediumHeavyNotHide" && n==="Hide");
    });
  }
  return [];
}
/* The row's name once its weapon or armor is known: "Longsword, +1" for
   the SRD's "Weapon, +1", else "Flame Tongue (Longsword)". */
function magicRowName(name, base){
  var plus = /^(Weapon|Armor), (\+\d)$/.exec(name);
  if(plus) return base + ", " + plus[2];
  return base ? name + " (" + base + ")" : name;
}

/* A magic item is its own row (never stacked): it keeps its own state,
   attunement and, for a Heavy Holster, the knives in it (it comes full).
   A magic weapon goes under Weapons with its weapon's numbers (readied
   if a hand is free) and its bonus, magic armor under Armor; for one of
   a kind ("any sword") `base` says which. Their properties in the notes
   and `baseWeapon` / `baseArmor` make the rules see the weapon or armor
   it is. Magic ammunition is gear, like arrows. A Dragon Wing Bow's
   dragon type, picked with its bow, is `breath`. */
export function addCatalogMagicItem(c, name, d, base, breath){
  var item = makeCatalogMagicItem(c, name, d, base, breath);
  c.inventory.push(item);
  if(item.type==="weapon") tryEquip(c, item);
  save();
  playAdd();
  return item;
}
/* The inventory row for a magic item, not yet added (the 2024
   artificer's Replicate Magic Item makes its items with it too). */
export function makeCatalogMagicItem(c, name, d, base, breath){
  var item = {name: name, type:"gear", magicItem: name, qty:1, equipped:false, notes: d.ammunition ? "ammunition" : ""};
  var wName = d.weapon || (d.weaponAny && base), w = wName && WEAPON_DATA[wName];
  var aName = d.armor || (d.armorAny && base), a = aName && ARMOR_DATA[aName];
  if(w) item = {
    name: magicRowName(name, d.weaponAny ? wName : ""), type:"weapon", magicItem: name, magic: true, baseWeapon: wName,
    qty:1, equipped:false, notes: w.properties||"",
    damageDice: w.damageDice||"", damageType: w.damageType||"", ability: w.finesse ? "finesse" : (w.ranged ? "dex" : "str"),
    proficient: isProficientWithWeapon(c, wName, w.category) || (d.blade && d.blade.proficientWith || []).some(function(n){ return isProficientWithWeapon(c, n, (WEAPON_DATA[n] || {}).category); }),
    magicBonus: d.bonus || 0
  };
  // A Sun Blade deals its blade's damage type.
  if(w && d.blade && d.blade.type) item.damageType = d.blade.type;
  if(a) item = {
    name: magicRowName(name, d.armorAny ? aName : ""), type:"armor", magicItem: name, magic: true, baseArmor: aName,
    qty:1, equipped:false, category: a.category, baseAC: a.baseAC, magicBonus: d.bonus || 0,
    strReq: d.noPenalty ? 0 : (a.strReq || 0), stealthDisadvantage: d.noPenalty ? false : !!a.stealthDisadvantage,
    notes: d.noPenalty ? "" : armorNote(a)
  };
  if(d.attunement) item.attuned = false;
  if(d.holster) item.knives = d.holster.capacity;
  if(w && d.breath && d.breath.types.indexOf(breath)!==-1) item.breathType = breath;
  return item;
}

/* Which weapon or armor a magic item of a kind is: a list in a bottom
   sheet (over the catalog), then onPick(base). */
function chooseMagicBase(name, d, onPick){
  var bases = magicItemBases(d);
  openBottomSheet(function(body, refresh, close){
    var head = document.createElement("div");
    head.className = "bs-header";
    head.innerHTML = "<div class='bs-title'>" + escapeHtml(name) + "</div>";
    body.appendChild(head);
    var p = document.createElement("p");
    p.className = "armory-base-help";
    p.textContent = "Which " + (d.weaponAny ? "weapon" : "armor") + " is it? (" + d.kind.replace(/^(Weapon|Armor) \((.+)\)$/, "$2") + ")";
    body.appendChild(p);
    var list = document.createElement("div");
    list.className = "armory-base-list";
    bases.forEach(function(b){
      var row = document.createElement("button");
      row.type = "button";
      row.className = "armory-base-row";
      var info = d.weaponAny ? (WEAPON_DATA[b].damageDice + " " + WEAPON_DATA[b].damageType.toLowerCase())
        : (ARMOR_CATEGORY_LABEL[ARMOR_DATA[b].category] + " · " + armorAcText(ARMOR_DATA[b]));
      row.innerHTML = "<span class='armory-base-name'>" + escapeHtml(b) + "</span><span class='armory-base-info'>" + escapeHtml(info) + "</span>";
      row.addEventListener("click", function(){ close(); onPick(b); });
      list.appendChild(row);
    });
    body.appendChild(list);
  });
}

/* A Dragon Wing Bow's dragon: its damage types in a bottom sheet, then
   onPick(type). (Also asked on the sheet by a bow that has none.) */
export function chooseBreathType(name, types, onPick){
  openBottomSheet(function(body, refresh, close){
    var head = document.createElement("div");
    head.className = "bs-header";
    head.innerHTML = "<div class='bs-title'>" + escapeHtml(name) + "</div>";
    body.appendChild(head);
    var p = document.createElement("p");
    p.className = "armory-base-help";
    p.textContent = "Which dragon's breath is in it? Its hits deal that type of damage too.";
    body.appendChild(p);
    var list = document.createElement("div");
    list.className = "armory-base-list";
    types.forEach(function(t){
      var row = document.createElement("button");
      row.type = "button";
      row.className = "armory-base-row";
      row.innerHTML = "<span class='armory-base-name'>" + escapeHtml(t) + "</span>";
      row.addEventListener("click", function(){ close(); onPick(t); });
      list.appendChild(row);
    });
    body.appendChild(list);
  });
}

var ADD = {weapon:addCatalogWeapon, armor:addCatalogArmor, gear:addCatalogGear, magic:addCatalogMagicItem};

/* Tap on a row: straight onto the sheet's character, or ask which one. */
function onAddFor(kind){
  return function(name, d){
    // A magic item of a kind ("any sword") asks which one first.
    if(kind==="magic" && (d.weaponAny || d.armorAny) && (target || state.characters.length)){
      chooseMagicBase(name, d, function(base){
        var added = function(breath){
          var add = function(c){
            var item = addCatalogMagicItem(c, name, d, base, breath);
            renderAll();
            showActionToast('Added "' + item.name + '" to ' + (c.name||"Unnamed") + "’s inventory.");
          };
          if(target) add(target);
          else if(state.characters.length) chooseCharacter(add, null, {always: true});
        };
        // A Dragon Wing Bow: then which dragon it's tied to.
        if(d.breath) chooseBreathType(name + " (" + base + ")", d.breath.types, added);
        else added();
      });
      return false;
    }
    if(target){ ADD[kind](target, name, d); renderAll(); return; }
    if(!state.characters.length){
      confirmDialog("No characters yet", "The Armory adds items to one of your characters. Create one now?", function(){
        document.getElementById("catalog-back").click();
        openWizard();
      });
      return false;
    }
    // Always asked, even with one character: the player sees who gets it.
    chooseCharacter(function(c){
      ADD[kind](c, name, d);
      renderAll();
      showActionToast('Added "' + name + '" to ' + (c.name||"Unnamed") + "’s inventory.");
    }, null, {always: true});
    return false;
  };
}

/* ---- Homebrew rows: Edit / Delete ---- */
function customActions(kind){
  return function(name, d){
    if(!d.custom) return [];
    return [
      {label:"Edit", title:"Edit "+name, onClick:function(){ editing[kind] = d.id; showCatalogCustomView(); }},
      {label:"Delete", title:"Delete "+name, danger:true, onClick:function(){ confirmDelete(kind, d.id); }}
    ];
  };
}

function confirmDelete(kind, id){
  var entry = getCustomItem(kind, id);
  if(!entry) return;
  var users = charactersWithItem(entry);
  confirmDialog("Delete "+entry.name+"?",
    users.length ? users.map(function(c){ return c.name||"A character"; }).join(", ")+(users.length>1 ? " have" : " has")+" it and will keep their copy. It just won't be in the Armory anymore."
                 : "This custom "+(kind==="weapon" ? "weapon" : "armor")+" will be removed from the Armory.",
    function(){
      deleteCustomItem(kind, id);
      afterChange();
      playDelete();
      showActionToast("Deleted "+entry.name+".");
    });
}

function afterChange(){
  refreshCatalog();
  renderAll(); // sheets show new or updated copies
}

/* Shared end of both forms. */
function finishSave(kind, saved, existing){
  playAdd();
  if(!existing && target){
    ADD[kind](target, saved.name, (kind==="weapon" ? WEAPON_DATA : ARMOR_DATA)[saved.name]);
    showActionToast("Created "+saved.name+" and added it to "+targetName()+".");
  } else {
    showActionToast((existing ? "Saved " : "Created ")+saved.name+"."+(existing ? "" : " It's under Homebrew for every character."));
  }
  afterChange();
}

function introFor(existing, noun){
  if(existing) return "Changes apply to every character that has it. Their quantity, magic bonus and proficiency stay as they are.";
  if(target) return "It's added to "+targetName()+" and kept under Homebrew, so other characters can take it too.";
  return "Saved in this browser under Homebrew, so any character can take it, here or from their sheet's Add "+noun+".";
}

/* ---- Weapon form ---- */
function splitProperties(e){
  if(e.tags) return {tags:e.tags.slice(), extra:e.extra||""};
  // Built from the properties text (entries saved before tags existed).
  var tags = [], rest = [];
  (e.properties||"").split(",").map(function(x){ return x.trim(); }).filter(Boolean).forEach(function(p){
    var tag = WEAPON_PROPS.find(function(t){ return p.toLowerCase()===t.toLowerCase(); });
    if(tag) tags.push(tag); else rest.push(p);
  });
  return {tags:tags, extra:rest.join(", ")};
}
function joinProperties(tags, extra){
  var parts = WEAPON_PROPS.filter(function(t){ return tags.indexOf(t)!==-1; })
    .map(function(t, i){ return i ? t.toLowerCase() : t; });
  if(extra.trim()) parts.push(parts.length ? extra.trim() : extra.trim().charAt(0).toUpperCase()+extra.trim().slice(1));
  return parts.join(", ");
}
var DICE_RE = /^\d*d\d+(\s*[+-]\s*\d+)?$/i;

function buildWeaponForm(container){
  var existing = editing.weapon ? getCustomItem("weapon", editing.weapon) : null;
  editing.weapon = null; // used up: leaving the form resets it to "new"
  var d = existing ? JSON.parse(JSON.stringify(existing)) : {name:"", category:"simple", ranged:false, damageDice:"1d6", damageType:"Slashing", properties:""};
  var props = splitProperties(d);
  var shell = homebrewShell(container, existing ? "Edit "+existing.name : "Create a weapon", introFor(existing, "Weapon"));

  var basics = shell.section("Basics");
  var nameF = textField("Weapon name *", d.name, "e.g. Trident of Returning");
  nameF.input.addEventListener("input", function(){ d.name = nameF.input.value; update(); });
  basics.appendChild(nameF.field);
  var row = document.createElement("div"); row.className = "cmp-form-row";
  row.appendChild(pickerField("Category", themedPicker({
    key:"arm:weapon:cat", search:false, value:d.category, placeholder:"Category", ariaLabel:"Category",
    groups:{"":[{value:"simple", label:"Simple"},{value:"martial", label:"Martial"}]},
    onPick:function(v){ d.category = v; update(); }
  })));
  row.appendChild(pickerField("Melee or ranged", themedPicker({
    key:"arm:weapon:range", search:false, value:d.ranged ? "ranged" : "melee", placeholder:"Melee or ranged", ariaLabel:"Melee or ranged",
    groups:{"":[{value:"melee", label:"Melee"},{value:"ranged", label:"Ranged"}]},
    onPick:function(v){ d.ranged = v==="ranged"; update(); }
  })));
  basics.appendChild(row);

  var dmg = shell.section("Damage");
  var dmgRow = document.createElement("div"); dmgRow.className = "cmp-form-row";
  var diceF = textField("Damage dice", d.damageDice, "e.g. 1d8 or 2d6");
  diceF.input.addEventListener("input", function(){ d.damageDice = diceF.input.value; update(); });
  dmgRow.appendChild(diceF.field);
  dmgRow.appendChild(pickerField("Damage type", themedPicker({
    key:"arm:weapon:dtype", search:false, value:d.damageType, placeholder:"Damage type", ariaLabel:"Damage type",
    groups:{"":[{value:"", label:"None", muted:true}].concat(DAMAGE_TYPES)},
    onPick:function(v){ d.damageType = v; update(); }
  })));
  dmg.appendChild(dmgRow);

  var propSec = shell.section("Properties");
  var pills = document.createElement("div"); pills.className = "cmp-kind-row";
  WEAPON_PROPS.forEach(function(t){
    var b = document.createElement("button");
    b.type = "button";
    function paint(){ var on = props.tags.indexOf(t)!==-1; b.className = "ff-pill"+(on ? " active" : ""); b.setAttribute("aria-pressed", on ? "true" : "false"); }
    b.textContent = t;
    b.addEventListener("click", function(){
      var i = props.tags.indexOf(t);
      if(i===-1) props.tags.push(t); else props.tags.splice(i, 1);
      paint(); update();
    });
    paint();
    pills.appendChild(b);
  });
  propSec.appendChild(pills);
  var hint = document.createElement("p"); hint.className = "cmp-form-hint";
  hint.textContent = "Finesse lets the wielder use Dexterity. Two-handed takes both hands.";
  propSec.appendChild(hint);
  var extraF = textField("Range and other details", props.extra, "e.g. thrown (20/60), versatile (1d10), returns when thrown");
  extraF.input.addEventListener("input", function(){ props.extra = extraF.input.value; update(); });
  propSec.appendChild(extraF.field);

  shell.actions(existing ? "Save changes" : target ? "Create and add to "+targetName() : "Create weapon", function(){
    var name = (d.name||"").trim();
    if(!name){ showActionToast("Give your weapon a name.", true); nameF.input.focus(); return; }
    var clash = itemNameProblem("weapon", name, existing && existing.id);
    if(clash){ showActionToast(clash, true); nameF.input.focus(); return; }
    if(d.damageDice.trim() && !DICE_RE.test(d.damageDice.trim())){ showActionToast("Damage dice look like 1d8 or 2d6+1.", true); diceF.input.focus(); return; }
    d.tags = props.tags; d.extra = props.extra.trim();
    d.properties = joinProperties(props.tags, props.extra);
    var saved = saveCustomItem("weapon", d);
    finishSave("weapon", saved, existing);
  });

  function update(){
    var p = joinProperties(props.tags, props.extra);
    var ab = weaponAbility({properties:p, ranged:d.ranged});
    previewCard(shell.preview,
      "<div class='cmp-preview-name'>"+escapeHtml((d.name||"").trim() || "Your weapon")+"</div>"+
      "<div class='cmp-preview-tags'><span class='cmp-tag-class'>"+(d.category==="martial" ? "Martial" : "Simple")+" "+(d.ranged ? "ranged" : "melee")+"</span>"+
        "<span class='cmp-custom-tag'>Custom</span></div>"+
      "<p class='arm-preview-damage'>"+escapeHtml(d.damageDice.trim() || "None")+(d.damageType ? " <span>"+escapeHtml(d.damageType.toLowerCase())+"</span>" : "")+"</p>"+
      facts([
        ["Properties", p || "None"],
        ["Attacks with", ab==="finesse" ? "Strength or Dexterity" : ab==="dex" ? "Dexterity" : "Strength"],
        ["Hands", /two-handed/i.test(p) ? "Both" : "One"],
        ["Proficiency", "Anyone proficient with "+(d.category==="martial" ? "martial" : "simple")+" weapons"]
      ]));
  }
  update();
}

/* ---- Armor form ---- */
function acText(e){
  var ac = Number(e.baseAC)||0;
  if(e.category==="shield") return "+"+ac+" AC";
  if(e.category==="heavy") return "AC "+ac;
  return "AC "+ac+" + Dex modifier"+(e.category==="medium" ? " (max 2)" : "");
}

function buildArmorForm(container){
  var existing = editing.armor ? getCustomItem("armor", editing.armor) : null;
  editing.armor = null;
  var d = existing ? JSON.parse(JSON.stringify(existing)) : {name:"", category:"light", baseAC:11, stealthDisadvantage:false};
  var shell = homebrewShell(container, existing ? "Edit "+existing.name : "Create armor", introFor(existing, "Armor"));

  var basics = shell.section("Basics");
  var row = document.createElement("div"); row.className = "cmp-form-row";
  var nameF = textField("Armor name *", d.name, "e.g. Dragon Scale Mail");
  nameF.input.addEventListener("input", function(){ d.name = nameF.input.value; update(); });
  row.appendChild(nameF.field);
  row.appendChild(pickerField("Category", themedPicker({
    key:"arm:armor:cat", search:false, value:d.category, placeholder:"Category", ariaLabel:"Category",
    groups:{"":[{value:"light", label:"Light armor"},{value:"medium", label:"Medium armor"},{value:"heavy", label:"Heavy armor"},{value:"shield", label:"Shield"}]},
    onPick:function(v){
      // A shield's number is a bonus: move an untouched value between the two.
      if(v==="shield" && d.category!=="shield" && d.baseAC>=10) d.baseAC = 2;
      else if(v!=="shield" && d.category==="shield" && d.baseAC<10) d.baseAC = 11;
      d.category = v; acF.input.value = d.baseAC; relabel(); update();
    }
  })));
  basics.appendChild(row);

  var prot = shell.section("Protection");
  var protRow = document.createElement("div"); protRow.className = "cmp-form-row";
  var acF = numberField("Base AC", d.baseAC, "11");
  acF.input.step = "1";
  acF.input.addEventListener("input", function(){ d.baseAC = parseInt(acF.input.value, 10)||0; update(); });
  protRow.appendChild(acF.field);
  protRow.appendChild(pickerField("Stealth", themedPicker({
    key:"arm:armor:stealth", search:false, value:d.stealthDisadvantage ? "dis" : "ok", placeholder:"Stealth", ariaLabel:"Stealth",
    groups:{"":[{value:"ok", label:"No penalty"},{value:"dis", label:"Disadvantage on Stealth"}]},
    onPick:function(v){ d.stealthDisadvantage = v==="dis"; update(); }
  })));
  prot.appendChild(protRow);
  var hint = document.createElement("p"); hint.className = "cmp-form-hint";
  prot.appendChild(hint);
  function relabel(){
    acF.field.querySelector("label").textContent = d.category==="shield" ? "AC bonus" : "Base AC";
    hint.textContent = {light:"Light armor adds the full Dexterity modifier.", medium:"Medium armor adds Dexterity, up to +2.",
      heavy:"Heavy armor ignores Dexterity.", shield:"A shield adds its bonus on top of armor, and takes a hand."}[d.category];
  }
  relabel();

  shell.actions(existing ? "Save changes" : target ? "Create and add to "+targetName() : "Create armor", function(){
    var name = (d.name||"").trim();
    if(!name){ showActionToast("Give your armor a name.", true); nameF.input.focus(); return; }
    var clash = itemNameProblem("armor", name, existing && existing.id);
    if(clash){ showActionToast(clash, true); nameF.input.focus(); return; }
    var saved = saveCustomItem("armor", d);
    finishSave("armor", saved, existing);
  });

  function update(){
    previewCard(shell.preview,
      "<div class='cmp-preview-name'>"+escapeHtml((d.name||"").trim() || "Your armor")+"</div>"+
      "<div class='cmp-preview-tags'><span class='cmp-tag-class'>"+escapeHtml(ARMOR_CATEGORY_LABEL[d.category]+(d.category==="shield" ? "" : " armor"))+"</span>"+
        "<span class='cmp-custom-tag'>Custom</span></div>"+
      "<p class='arm-preview-damage'>"+escapeHtml(acText(d))+"</p>"+
      facts([["Stealth", d.stealthDisadvantage ? "Disadvantage" : "No penalty"], ["Hands", d.category==="shield" ? "One" : "None"]]));
  }
  update();
}

/* ---- Sections ---- */
function weaponSection(){
  // A Gunslinger class character's Firearms are the class's own guns.
  var catalog = weaponCatalogFor(target);
  return {
    key: "weapons", label: "Weapons", noun: "weapon", searchPlaceholder: "Search all weapons…",
    groups: catalog.groups, data: catalog.data, // Homebrew is merged in (and kept current) by custom-items.js
    renderSub: function(name, d){ return d.properties || ""; },
    renderRight: function(name, d){ return [d.damageDice||"", d.damageType||""]; },
    searchText: function(name, d){ return name+" "+(d.properties||"")+" "+(d.damageType||"")+(d.custom ? " custom homebrew" : ""); },
    onAdd: onAddFor("weapon"),
    rowActions: customActions("weapon"),
    renderCustomForm: function(container){ buildWeaponForm(container); }
  };
}

function armorSection(){
  return {
    key: "armor", label: "Armor", noun: "armor", searchPlaceholder: "Search all armor…",
    groups: ARMOR_GROUPS, data: ARMOR_DATA,
    renderSub: function(name, d){ return d.stealthDisadvantage ? "Disadvantage on Stealth checks" : ""; },
    renderRight: function(name, d){
      return [armorAcText(d), ARMOR_CATEGORY_LABEL[d.category]||""];
    },
    // The list says "Plate" and "Leather"; people type "plate armor".
    aliases: function(name, d){ return d.category==="shield" ? [] : [name + " armor"]; },
    searchText: function(name, d){ return name+" "+(ARMOR_CATEGORY_LABEL[d.category]||"")+(d.custom ? " custom homebrew" : ""); },
    onAdd: onAddFor("armor"),
    rowActions: customActions("armor"),
    renderCustomForm: function(container){ buildArmorForm(container); }
  };
}

function gearSection(){
  return {
    key: "gear", label: "Gear", noun: "gear", searchPlaceholder: "Search all gear…",
    groups: GEAR_GROUPS, data: GEAR_DATA,
    // A pack's contents, or how many a purchase is (20 arrows).
    renderSub: function(name, d){ return d.qty ? "Comes as " + d.qty : d.notes && d.notes!=="spellcasting focus" ? d.notes : ""; },
    renderRight: function(name, d){ return [d.cost, d.weight ? d.weight + " lb" : ""]; },
    searchText: function(name, d){ return name+" "+(d.notes||""); },
    onAdd: onAddFor("gear")
  };
}

/* The magic items list. `only` keeps just the magic weapons or armor:
   the Add Weapon and Add Armor lists' own tab. */
var MAGIC_ONLY = {
  weapons: {key:"magic-weapons", label:"Magic weapons", fits:function(d){ return d.weapon || d.weaponAny; }},
  armor: {key:"magic-armor", label:"Magic armor", fits:function(d){ return d.armor || d.armorAny; }}
};
function magicSection(only){
  var groups = MAGIC_ITEM_GROUPS, kind = MAGIC_ONLY[only];
  if(kind){
    groups = {};
    Object.keys(MAGIC_ITEM_GROUPS).forEach(function(g){
      var names = MAGIC_ITEM_GROUPS[g].filter(function(n){ return kind.fits(MAGIC_ITEM_DATA[n]); });
      if(names.length) groups[g] = names;
    });
  }
  return {
    key: kind ? kind.key : "magic", label: kind ? kind.label : "Magic items",
    noun: "magic item", searchPlaceholder: "Search " + (kind ? kind.label.toLowerCase() : "magic items") + "…",
    groups: groups, data: MAGIC_ITEM_DATA,
    renderSub: function(name, d){ return d.kind + (d.attunement ? " (requires attunement" + (d.attuneBy ? " by " + d.attuneBy : "") + ")" : ""); },
    renderRight: function(name, d){ return [d.rarity]; },
    searchText: function(name, d){ return name+" "+d.kind+" "+d.rarity+" "+d.text; },
    onAdd: onAddFor("magic")
  };
}

/* opts: forCharacter (from a sheet: adds go straight to it) and only
   ("weapons" | "armor" | "gear": that list and its magic items;
   "magic": just the magic items). */
export function openArmory(opts){
  opts = opts || {};
  target = opts.forCharacter || null;
  var sections = opts.only==="weapons" ? [weaponSection(), magicSection("weapons")] : opts.only==="armor" ? [armorSection(), magicSection("armor")] : opts.only==="gear" ? [gearSection(), magicSection()]
    : opts.only==="magic" ? [magicSection()]
    : [weaponSection(), armorSection(), gearSection(), magicSection()];
  openCatalogPicker({
    sections: sections,
    onClose: function(){ target = null; editing = {weapon:null, armor:null}; renderAll(); }
  });
}
export function openWeaponPicker(c){ openArmory({only:"weapons", forCharacter:c}); }
export function openArmorPicker(c){ openArmory({only:"armor", forCharacter:c}); }
export function openGearPicker(c){ openArmory({only:"gear", forCharacter:c}); }
export function openMagicItemPicker(c){ openArmory({only:"magic", forCharacter:c}); }
