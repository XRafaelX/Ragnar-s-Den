/* The background's starting equipment, as the creation wizard's Equipment
   step and the Inventory tab's one-time card show it: what comes in the
   kit, then a picker for each choice it asks for (a trinket is rolled,
   with "Roll again", or chosen from its table). Picks start filled, so
   nothing blocks; see js/core/background-gear.js. */
import { ce, escapeHtml } from "../core/helpers.js";
import { themedPicker } from "./themed-picker.js";
import { kitSlots, kitItems, fillKitPicks, keptKitLabel, coinsText, rollTrinket, trinketTable } from "../core/background-gear.js";

/* picks: the object the choices are kept in (changed in place); ctx:
   {toolPicks}; keyPrefix: themedPicker keys; onChange(): redraw.
   keep(item) (optional): supplies aren't tracked, so only the items it
   passes are listed, and the only choices asked are a 2024 background's
   equipment or gold and one between weapons (a Gladiator's trident or
   net). The others take their first option without being written to
   `picks`, so they aren't mistaken for the player's own later. */
export function renderKitPicker(background, picks, ctx, keyPrefix, onChange, keep){
  var box = ce("div", "bgk-box");
  var chosen = fillKitPicks(background, keep ? Object.assign({}, picks) : picks, ctx, null, keep);
  var slots = kitSlots(background, chosen, "", keep).filter(function(s){ return !keep || s.key === "gold" || s.weapons; });
  var res = kitItems(background, picks, ctx, null, keep);
  var list = ce("p", "bgk-items");
  var names = res.items.map(function(i){ return (i.qty > 1 ? i.qty + " × " : "") + i.name; }).join(", ");
  // (Just coins for a 2024 background's gold in place of its kit.)
  var coins = coinsText(res.coins);
  list.textContent = (names && coins ? names + ", and " + coins : names || coins.charAt(0).toUpperCase() + coins.slice(1)) + ".";
  // (The kit-or-gold choice says it itself when it lists what's left.)
  if(!(keep && slots.some(function(s){ return s.key === "gold"; }))) box.appendChild(list);
  if(!keep) res.notes.forEach(function(t){ var p = ce("p", "bgk-note"); p.textContent = t; box.appendChild(p); });
  slots.forEach(function(s){
    if(keep && s.key === "gold") s.options[0].label = keptKitLabel(background, picks, ctx, keep);
    var row = ce("div", "bgk-slot");
    var label = ce("p", "lu-choice-title");
    label.textContent = s.label;
    row.appendChild(label);
    var field = ce("div", "field fp-field bgk-field" + (keep && s.key === "gold" ? " bgk-wrap" : ""));
    var table = s.kind === "trinket" && trinketTable(s.table);
    field.appendChild(themedPicker({
      key: keyPrefix + ":" + s.key, ariaLabel: s.label, placeholder: "Choose…", search: s.options.length > 12, sheet: s.options.length > 12,
      groups: {"": s.options}, value: chosen[s.key],
      onPick: function(v){ picks[s.key] = v; onChange(); }
    }));
    row.appendChild(field);
    if(table){
      var again = ce("button", "btn small ghost bgk-roll");
      again.type = "button";
      again.textContent = "Roll again";
      again.title = "Roll a d100 on the " + table.label + " table (" + table.source + ")";
      again.addEventListener("click", function(){ picks[s.key] = String(rollTrinket(s.table)); onChange(); });
      row.appendChild(again);
    }
    box.appendChild(row);
  });
  return box;
}
export function kitIntroHtml(background, noSupplies){
  var article = /^[AEIOU]/.test(background) ? "an " : "a ";
  if(noSupplies) return "<b>From your background:</b> the coins " + article + escapeHtml(background) + " starts with, and any weapon. Its clothes, tools and keepsakes are left out because you aren't tracking supplies.";
  return "<b>From your background:</b> what " + article + escapeHtml(background) + " starts with. It goes in your pack, and the coins in your purse.";
}
