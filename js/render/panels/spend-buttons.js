import { makeDiceSvg } from "../../ui/svg-icons.js";
import { openBottomSheet } from "../../ui/bottom-sheet.js";
import { sheetTop, lead, sheetButton } from "./paladin.js";

/* ---------------- What a pool pays for ----------------
   The buttons on a Vitals row whose points or uses buy several things (ki
   and Focus, sorcery points, Bardic Inspiration): one each, spent with one
   tap. Several versions of one thing (Shadow Arts' spells, the level of a
   twinned spell) share a button that opens a small sheet. The full rules are
   on the Features tab, and in the tooltips.

   o: {actions (each {name, short, detail, roll}), problem(a) (why it can't
   be used now, or ""), cost(a) ({short: "1", long: "1 ki"}, both "" when
   there's nothing to say), sheet(a) ({button, title}, or nothing for a
   button of its own), spend(a)}. */
export function spendRow(o){
  if(!o.actions.length) return null;
  var row = wideRow(), opened = {};
  o.actions.forEach(function(a){
    var s = o.sheet && o.sheet(a), cost = o.cost(a);
    if(!s){
      row.appendChild(spendButton(a.roll ? makeDiceSvg() : "", withCost(a.short || a.name, cost.short), withCost(a.name, cost.long),
        a.detail, o.problem(a), function(){ o.spend(a); }));
      return;
    }
    if(opened[s.title]) return;
    opened[s.title] = true;
    var all = o.actions.filter(function(x){ var t = o.sheet(x); return t && t.title===s.title; });
    // (The button says the cost when every choice has the same one.)
    var same = all.every(function(x){ return o.cost(x).short===cost.short; });
    var none = all.every(function(x){ return o.problem(x); });
    row.appendChild(spendButton("", withCost(s.button, same ? cost.short : ""), withCost(s.button, same ? cost.long : ""),
      sameDetail(all) ? a.detail : "", none ? o.problem(a) : "", function(){ openChoices(s.title, all, o); }));
  });
  return row;
}
/* A row of buttons under the text and the counter (`res-wide`, placed by
   resourceRowEl in vitals.js). */
export function wideRow(){
  var row = document.createElement("div");
  row.className = "inv-roll-actions res-wide";
  return row;
}
/* label: the whole name and cost, for a screen reader. off: why it's greyed. */
export function spendButton(icon, text, label, title, off, onClick){
  var b = document.createElement("button");
  b.type = "button"; b.className = "btn small inv-roll-btn res-roll-btn";
  b.innerHTML = icon;
  b.appendChild(document.createTextNode(text));
  b.setAttribute("aria-label", label);
  if(off || title) b.title = off || title;
  b.disabled = !!off;
  b.addEventListener("click", onClick);
  return b;
}
function withCost(text, cost){ return cost ? text + " · " + cost : text; }
function sameDetail(all){ return all.every(function(x){ return x.detail===all[0].detail; }); }
function openChoices(title, all, o){
  openBottomSheet(function(body, refresh, close){
    sheetTop(body, title, close);
    if(sameDetail(all)) lead(body, all[0].detail);
    choiceList(body, all, o, close);
  });
}
/* One button per choice: picking one closes the sheet and pays for it. Each
   says what it does when they don't all do the same. words(a): its text, when
   it isn't the name and the cost. */
export function choiceList(body, actions, o, close, words){
  var list = document.createElement("div"), same = words || sameDetail(actions);
  list.className = "pal-sheet-list";
  actions.forEach(function(a){
    var off = o.problem(a);
    list.appendChild(sheetButton(words ? words(a) : withCost(a.short || a.name, o.cost(a).long), function(){ close(); o.spend(a); }, !!off, off));
    if(same) return;
    var why = document.createElement("div");
    why.className = "res-hint";
    why.textContent = a.detail;
    list.appendChild(why);
  });
  body.appendChild(list);
}
