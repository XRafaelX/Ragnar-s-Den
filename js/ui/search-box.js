/* ---------------- The search box ----------------
   What every search box shares (the dropdowns' own aside): a round × that
   clears it while there's text, Escape that clears it before it closes
   anything, Enter and the down arrow that go on to the results, and a
   phone keyboard that leaves names alone ("Melf" stays Melf).

   searchBox(input, opts) wraps the input, where it stands if it's already
   on the page, and returns the wrapper:
     label      what it searches, for screen readers
     className  extra class for the wrapper (its margins, sticking to the top)
     first      function(): the first result to go to, or null
     count      true: room for a number of results, set with
                showCount(input, n) (null takes it away) */
import { makeXSvg } from "./svg-icons.js";

/* A mouse and, most likely, a keyboard. On a phone the focus stays off
   the results and the on-screen keyboard is put away instead. */
export function hasKeyboard(){
  return !!window.matchMedia && window.matchMedia("(hover:hover) and (pointer:fine)").matches;
}

export function clearSearch(input){
  input.value = "";
  input.dispatchEvent(new Event("input", {bubbles: true}));
  input.focus();
}

export function searchBox(input, opts){
  opts = opts || {};
  if(opts.label) input.setAttribute("aria-label", opts.label);
  input.autocomplete = "off";
  input.spellcheck = false;
  input.setAttribute("autocorrect", "off");
  input.setAttribute("autocapitalize", "off");
  input.setAttribute("enterkeyhint", "search");

  var wrap = document.createElement("span");
  wrap.className = "search-field" + (opts.className ? " " + opts.className : "");
  if(input.parentNode) input.parentNode.insertBefore(wrap, input);
  wrap.appendChild(input);
  if(opts.count){
    wrap.classList.add("has-count");
    var count = document.createElement("span");
    count.className = "search-count";
    count.setAttribute("role", "status");
    wrap.appendChild(count);
  }
  // (Shown by the stylesheet while the box has text.)
  var x = document.createElement("button");
  x.type = "button";
  x.className = "search-clear";
  x.title = "Clear search";
  x.setAttribute("aria-label", "Clear search");
  x.innerHTML = makeXSvg();
  x.addEventListener("click", function(){ clearSearch(input); });
  wrap.appendChild(x);

  input.addEventListener("keydown", function(e){
    if(e.isComposing) return;
    if(e.key==="Escape" && input.value){
      e.preventDefault(); e.stopPropagation(); // (the sheet or page it's on stays open)
      clearSearch(input);
    } else if(e.key==="Enter" && !hasKeyboard()) input.blur();
    else if(e.key==="Enter" || e.key==="ArrowDown"){
      var first = opts.first && opts.first();
      if(first){ e.preventDefault(); first.focus(); }
    }
  });
  return wrap;
}

export function showCount(input, n){
  var el = input.parentNode.querySelector(".search-count");
  el.innerHTML = n==null ? "" : n + "<span class='visually-hidden'>" + (n===1 ? " match" : " matches") + "</span>";
  el.title = n==null ? "" : n===1 ? "1 match" : n + " matches";
}
