import { save } from "../../core/state.js";
import { ce, concentratingOn, concentrationLabel, endConcentration } from "../../core/helpers.js";
import { SPELL_DATA, catalogSpellName } from "../../data/spells.js";
import { renderAll } from "../sheet.js";
import { openBottomSheet } from "../../ui/bottom-sheet.js";
import { logRoll } from "../../dice/dice.js";
import { openSpellNamed } from "./spells.js";

/* ---------------- What you're concentrating on ----------------
   The last row of the spell slots while you are: one circle, since you can
   only hold one, glowing beside the spell's name, with Stop at its end.
   (On Vitals for a character without a Spells tab.) A tap opens the spell,
   which can be stopped there too. */

/* What each character held when it was last drawn, so the circle lights up
   when something starts and not on every redraw. */
var heldAtRender = {};

export function concentrationRow(c){
  var held = concentratingOn(c), before = heldAtRender[c.id];
  heldAtRender[c.id] = held ? held.name : "";
  if(!held) return null;
  var starts = before!==undefined && before!==held.name;
  var row = ce("div", "slot-row conc-row" + (starts ? " conc-starts" : ""));
  var what = ce("div", "slot-row-name"), active = ce("b"), kind = ce("span");
  active.textContent = "Active";
  kind.textContent = SPELL_DATA[catalogSpellName(held.name)] ? "spell" : "feature";
  what.appendChild(active); what.appendChild(kind);

  var open = ce("button", "conc-open"), pip = ce("span", "conc-pip"), text = ce("span", "slot-row-name");
  var name = ce("b"), state = ce("span");
  open.type = "button";
  open.title = "Show " + held.name;
  name.textContent = held.name;
  state.textContent = "Concentrating";
  text.appendChild(name); text.appendChild(state);
  open.appendChild(pip); open.appendChild(text);
  open.addEventListener("click", function(){ if(!openSpellNamed(c, held.name)) openHeldSheet(c, held); });

  var stop = ce("button", "btn small");
  stop.type = "button"; stop.textContent = "Stop";
  stop.title = "Stop concentrating on " + held.name;
  stop.setAttribute("aria-label", stop.title);
  stop.addEventListener("click", function(){ stopConcentrating(c); });
  row.appendChild(what); row.appendChild(open); row.appendChild(stop);
  return row;
}

/* The effect or smite that needed it ends too. */
export function stopConcentrating(c){
  var held = endConcentration(c);
  if(held) logRoll(concentrationLabel(held.concentration), "Ended: you stopped concentrating.");
  save(); renderAll();
}

/* For what has no details on the Spells tab: a feature (Event Horizon), or
   a spell from a scroll or an item. */
function openHeldSheet(c, held){
  openBottomSheet(function(body, refresh, close){
    var head = ce("div", "bs-header"), title = ce("div", "bs-title"), x = ce("button", "bs-close");
    title.textContent = held.name;
    x.type = "button"; x.textContent = "✕"; x.title = "Close"; x.setAttribute("aria-label", "Close");
    x.addEventListener("click", close);
    head.appendChild(title); head.appendChild(x);
    body.appendChild(head);
    [(SPELL_DATA[catalogSpellName(held.name)] || {}).summary,
      "You're concentrating on it. It ends if you concentrate on something else, take damage and fail the Constitution save, drop to 0 hit points or are incapacitated."].forEach(function(t){
      if(!t) return;
      var p = ce("p", "spell-detail-text");
      p.textContent = t;
      body.appendChild(p);
    });
    var stop = ce("button", "btn");
    stop.type = "button"; stop.textContent = "Stop concentrating";
    stop.addEventListener("click", function(){ close(); stopConcentrating(c); });
    body.appendChild(stop);
  });
}
