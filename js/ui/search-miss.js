/* What a search box shows when no name matches: a line saying so and, when
   the typing was close to some names, those names to tap ("Did you mean
   Magic Missile?"). onPick(name) puts that name in the box.
   tapRow(buttons, ask) is such a row of its own: [{text, onClick}]. */
import { closestNames } from "../core/search.js";

export function searchMiss(message, names, query, onPick){
  var box = document.createElement("div");
  box.className = "search-miss";
  var line = document.createElement("p");
  line.textContent = message;
  box.appendChild(line);
  var close = closestNames(names, query);
  if(!close.length) return box;
  box.appendChild(tapRow(close.map(function(name){ return {text: name, onClick: function(){ onPick(name); }}; }), "Did you mean"));
  return box;
}

export function tapRow(buttons, ask){
  var row = document.createElement("div");
  row.className = "search-miss-names";
  if(ask){
    var lead = document.createElement("span");
    lead.textContent = ask;
    row.appendChild(lead);
  }
  buttons.forEach(function(x){
    var b = document.createElement("button");
    b.type = "button";
    b.className = "ff-pill";
    b.textContent = x.text;
    b.addEventListener("click", x.onClick);
    row.appendChild(b);
  });
  return row;
}
export function matchesText(n){ return n===1 ? "1 match" : n + " matches"; }
