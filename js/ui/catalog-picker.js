/* ---------------- Full-page catalog picker ----------------
   A generic "browse & add" page (search, category pills, grouped list,
   a custom-entry form behind the + FAB) used for Add Weapon / Add Armor,
   and for the standalone Armory reachable from the sidebar (which shows
   both as switchable sections/tabs). */
import { makeCheckCheckSvg } from "./svg-icons.js";
import { themedPicker } from "./themed-picker.js";
import { searchFor, bestFirst } from "../core/search.js";
import { searchMiss, tapRow, matchesText } from "./search-miss.js";
import { searchBox, clearSearch, showCount, hasKeyboard } from "./search-box.js";

var state = null;

function activeSection(){ return state.sections[state.activeSectionIndex]; }

function makePill(label, active, onClick){
  var b = document.createElement("button");
  b.className = "ff-pill" + (active ? " active" : "");
  b.textContent = label;
  b.addEventListener("click", onClick);
  return b;
}

/* ---- What the search finds ----
   Names only, so a search for "fly" isn't every spell that mentions
   flying. When no name on the page fits, the names it was close to are
   offered, and a section with searchText(name, d) also lists the entries
   whose details mention every word ("stealth": the backgrounds that teach
   it). Spells leave searchText out: they're only ever found by name.
   A section can add aliases(name, d), other names an entry goes by
   ("Plate armor"), and noun, for "No spell with that name."
   Returns the groups to draw (the best match first), and `miss` when no
   name fits: {elsewhere}, the other categories where one does, as
   [{label, count}]. */
function findEntries(section, groups){
  var find = searchFor(state.query);
  if(find.empty) return {groups: groups, miss: null};
  function rankOf(name){
    return find.rank([name].concat(section.aliases ? section.aliases(name, section.data[name]||{}) : []));
  }
  var hits = bestFirst(groups, rankOf);
  if(hits.length) return {groups: hits, miss: null};
  var elsewhere = Object.keys(section.groups).map(function(g){
    return {label: g, count: section.groups[g].filter(function(name){ return rankOf(name)!==-1; }).length};
  }).filter(function(g){ return g.count; });
  return {
    groups: elsewhere.length || !section.searchText ? [] : bestFirst(groups, function(name){
      return find.mentions(section.searchText(name, section.data[name]||{})) ? 0 : -1;
    }),
    miss: {elsewhere: elsewhere}
  };
}

/* The lines over the list (or in its place) when no name fits. */
function missBox(section, found){
  var typed = state.query.trim();
  var there = found.miss.elsewhere, box;
  if(there.length){
    // The category picked hides them: one tap to where they are, or to
    // all of them when they're spread over more than three.
    box = searchMiss("No matches in " + state.activeGroup + ".", [], typed);
    box.appendChild(tapRow(there.length > 3
      ? [{text: "Show all " + there.reduce(function(sum, g){ return sum + g.count; }, 0) + " matches", onClick: function(){ pickGroup("all"); }}]
      : there.map(function(g){ return {text: matchesText(g.count) + " in " + g.label, onClick: function(){ pickGroup(g.label); }}; })));
    return box;
  }
  var all = [];
  Object.keys(section.groups).forEach(function(g){ all = all.concat(section.groups[g]); });
  // (The text stays from tab to tab, so say that it's this one's list.)
  box = searchMiss("No " + (section.noun || "entry") + " with that name" + (state.sections.length > 1 ? " on this tab." : "."), all, typed, function(name){
    document.getElementById("catalog-search").value = state.query = name;
    // (It may be in another category than the one picked.)
    if(state.activeGroup!=="all" && section.groups[state.activeGroup].indexOf(name)===-1) state.activeGroup = "all";
    renderPills();
    renderListFromTop();
  });
  if(found.groups.length){
    var also = document.createElement("p");
    also.textContent = "These mention \u201c" + typed + "\u201d:";
    box.appendChild(also);
  }
  return box;
}

/* A new search, category or tab starts at the top of its list; without
   this it opened wherever the last one was scrolled to. */
function renderListFromTop(){
  renderList();
  document.getElementById("catalog-list").scrollTop = 0;
}

function renderSectionTabs(){
  var tabsEl = document.getElementById("catalog-tabs");
  tabsEl.innerHTML = "";
  if(state.sections.length < 2){
    tabsEl.style.display = "none";
    return;
  }
  tabsEl.style.display = "flex";
  state.sections.forEach(function(section, i){
    var b = document.createElement("button");
    b.className = "catalog-tab-btn" + (i===state.activeSectionIndex ? " active" : "");
    b.textContent = section.label;
    b.addEventListener("click", function(){
      if(state.activeSectionIndex===i) return;
      state.activeSectionIndex = i;
      state.activeGroup = "all";
      // (What was typed stays: the next tab is searched for the same thing.)
      document.getElementById("catalog-search").placeholder = section.searchPlaceholder || "Search…";
      renderCustomForm();
      renderSectionTabs();
      renderPills();
      renderListFromTop();
    });
    tabsEl.appendChild(b);
  });
}

/* The category pills sit on one line that scrolls sideways (a swipe, or
   the mouse wheel), faded at an edge with more beyond it. When they don't
   all fit, a ⋯ button at the end lists every category. Picking one keeps
   the line where it was and slides the picked pill into view. */
var pillObserver = null;

function pickGroup(g){
  state.activeGroup = g;
  renderPills();
  renderListFromTop();
}

function updatePillOverflow(){
  var scroller = document.querySelector("#catalog-pills .catalog-pill-scroll");
  if(!scroller) return;
  var max = scroller.scrollWidth - scroller.clientWidth;
  scroller.classList.toggle("fade-left", scroller.scrollLeft > 1);
  scroller.classList.toggle("fade-right", scroller.scrollLeft < max - 1);
  document.getElementById("catalog-pills").classList.toggle("overflowing", max > 1);
}

function revealActivePill(scroller){
  var pill = scroller.querySelector(".ff-pill.active");
  if(!pill) return;
  var left = pill.offsetLeft - scroller.offsetLeft, right = left + pill.offsetWidth;
  if(left < scroller.scrollLeft) scroller.scrollLeft = left - 16;
  else if(right > scroller.scrollLeft + scroller.clientWidth) scroller.scrollLeft = right - scroller.clientWidth + 16;
}

function renderPills(){
  var section = activeSection();
  var pillRow = document.getElementById("catalog-pills");
  if(section.renderBody){ pillRow.innerHTML = ""; return; }   // a tab that draws itself has no categories
  var old = pillRow.querySelector(".catalog-pill-scroll");
  var keepScroll = old ? old.scrollLeft : 0;
  pillRow.innerHTML = "";

  var scroller = document.createElement("div");
  scroller.className = "catalog-pill-scroll";
  var groups = Object.keys(section.groups);
  scroller.appendChild(makePill("All", state.activeGroup==="all", function(){ pickGroup("all"); }));
  groups.forEach(function(g){
    scroller.appendChild(makePill(g, state.activeGroup===g, function(){ pickGroup(g); }));
  });
  scroller.addEventListener("scroll", updatePillOverflow, {passive:true});
  // A mouse wheel scrolls the line sideways.
  scroller.addEventListener("wheel", function(e){
    if(!e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    if(scroller.scrollWidth <= scroller.clientWidth) return;
    e.preventDefault();
    scroller.scrollLeft += e.deltaY;
  }, {passive:false});
  pillRow.appendChild(scroller);

  var more = themedPicker({
    variant: "field", search: false, sheet: true,
    value: state.activeGroup, placeholder: "Categories", ariaLabel: "All categories",
    triggerClass: "catalog-pill-more-btn",
    groups: { "": [{value:"all", label:"All"}].concat(groups.map(function(g){ return {value:g, label:g}; })) },
    onPick: pickGroup
  });
  more.classList.add("catalog-pill-more");
  more.querySelector(".tp-trigger").insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>');
  pillRow.appendChild(more);

  scroller.scrollLeft = keepScroll;
  revealActivePill(scroller);
  updatePillOverflow();
  // Sizes are only known once the overlay shows, and change with the window.
  if(pillObserver) pillObserver.disconnect();
  if(typeof ResizeObserver !== "undefined"){
    pillObserver = new ResizeObserver(updatePillOverflow);
    pillObserver.observe(scroller);
  }
}

/* A tap anywhere else closes an open ⋯ row menu. (One listener for the
   page, while it's open: one per row piled up with every letter typed.) */
function closeRowMenus(){
  document.querySelectorAll(".catalog-row-dropdown.open").forEach(function(el){ el.classList.remove("open"); });
}

/* Enter or Space taps the row; the arrows go from row to row, and up from
   the first one back to the search. */
function onRowKey(e){
  // (Enter held down since the search doesn't press the row it landed on.)
  if(e.key==="Enter" || e.key===" "){ e.preventDefault(); if(!e.repeat) e.currentTarget.click(); return; }
  if(e.key!=="ArrowDown" && e.key!=="ArrowUp") return;
  e.preventDefault();
  var rows = Array.prototype.slice.call(document.querySelectorAll("#catalog-list .catalog-row-left"));
  var to = rows[rows.indexOf(e.currentTarget) + (e.key==="ArrowDown" ? 1 : -1)];
  if(to) to.focus();
  else if(e.key==="ArrowUp") document.getElementById("catalog-search").focus();
}

function renderRow(section, name, d){
  var row = document.createElement("div");
  row.className = "catalog-row";

  // The left part is the row's button for a keyboard (the ⋯ menu is one of
  // its own); a tap anywhere on the row does the same.
  var left = document.createElement("div");
  left.className = "catalog-row-left";
  left.setAttribute("role", "button");
  left.tabIndex = 0;
  left.addEventListener("keydown", onRowKey);
  var nameEl = document.createElement("div");
  nameEl.className = "catalog-row-name";
  nameEl.textContent = name;
  left.appendChild(nameEl);
  // Something the character already has (a spell on the sheet, or from a
  // feat): dimmed with a short tag. A tap still only explains, via onAdd.
  function markHeld(){
    var held = section.rowHeld ? section.rowHeld(name, d) : "";
    var tag = nameEl.querySelector(".catalog-held-tag");
    row.classList.toggle("is-held", !!held);
    if(!held){ if(tag) tag.remove(); return; }
    if(!tag){ tag = document.createElement("span"); tag.className = "catalog-held-tag"; nameEl.appendChild(tag); }
    tag.textContent = held;
  }
  markHeld();
  var sub = section.renderSub ? section.renderSub(name, d) : "";
  if(sub){
    var subEl = document.createElement("div");
    subEl.className = "catalog-row-sub";
    subEl.textContent = sub;
    left.appendChild(subEl);
  }
  var detail = section.renderDetail ? section.renderDetail(name, d) : "";
  if(detail){
    var detailEl = document.createElement("div");
    detailEl.className = "catalog-row-detail";
    detailEl.textContent = detail;
    left.appendChild(detailEl);
  }
  row.appendChild(left);

  var right = document.createElement("div");
  right.className = "catalog-row-right";
  var parts = section.renderRight ? section.renderRight(name, d) : [];
  parts.forEach(function(text, i){
    if(!text) return;
    var el = document.createElement("div");
    el.className = i===0 ? "catalog-row-primary" : "catalog-row-secondary";
    el.textContent = text;
    right.appendChild(el);
  });

  // A section can add small buttons to a row (Edit / Delete / Customize on
  // custom items): [{label, title, danger, onClick}].
  // They are hidden behind a ⋯ menu button to keep rows compact.
  var actions = section.rowActions ? section.rowActions(name, d) : [];
  if(actions.length){
    var menuWrap = document.createElement("div");
    menuWrap.className = "catalog-row-menu";

    var menuBtn = document.createElement("button");
    menuBtn.type = "button";
    menuBtn.className = "catalog-row-menu-btn";
    menuBtn.title = "More options";
    menuBtn.setAttribute("aria-label", "More options");
    menuBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>';

    var dropdown = document.createElement("div");
    dropdown.className = "catalog-row-dropdown";
    // Prevent clicks inside the dropdown from bubbling to the list
    // (which would trigger the row below or close the menu prematurely)
    dropdown.addEventListener("click", function(e){ e.stopPropagation(); });

    actions.forEach(function(a){
      var b = document.createElement("button");
      b.type = "button";
      b.className = "catalog-dropdown-item" + (a.danger ? " danger" : "");
      b.textContent = a.label;
      if(a.title) b.title = a.title;
      b.addEventListener("click", function(e){
        e.stopPropagation();
        dropdown.classList.remove("open");
        a.onClick();
      });
      dropdown.appendChild(b);
    });

    menuBtn.addEventListener("click", function(e){
      e.stopPropagation();
      var isOpen = dropdown.classList.contains("open");
      closeRowMenus(); // (any other open one)
      if(!isOpen) dropdown.classList.add("open");
    });

    menuWrap.appendChild(menuBtn);
    menuWrap.appendChild(dropdown);
    row.appendChild(menuWrap);
    row.classList.add("has-menu");
  }
  row.appendChild(right);

  row.addEventListener("click", function(){
    var ok = section.onAdd(name, d);
    if(ok===false) return;
    markHeld(); // (now on the sheet)
    // Brief "Added" badge after the name. A separate element (rather
    // than editing the name text) so quick repeat taps can't leave it
    // stuck on the name.
    var badge = nameEl.querySelector(".catalog-added-badge");
    if(!badge){
      badge = document.createElement("span");
      badge.className = "catalog-added-badge";
      badge.innerHTML = makeCheckCheckSvg() + "Added";
      nameEl.appendChild(badge);
    }
    row.classList.add("added");
    clearTimeout(row._addedTimer);
    row._addedTimer = setTimeout(function(){
      row.classList.remove("added");
      badge.remove();
    }, 900);
  });

  return row;
}

function renderList(){
  var section = activeSection();
  var listEl = document.getElementById("catalog-list");
  listEl.innerHTML = "";
  // A tab can draw its own page instead of a list (section.renderBody(el),
  // the Compendium's Tier list): no search box, no category pills.
  document.getElementById("catalog-overlay").classList.toggle("body-mode", !!section.renderBody);
  listEl.classList.toggle("custom-body", !!section.renderBody);
  if(section.renderBody){
    showCount(document.getElementById("catalog-search"), null);
    listEl.classList.remove("long-right");
    section.renderBody(listEl);
    return;
  }
  // A list where some row's right column is too long to sit beside the
  // name on a phone (a feat's prerequisite, a race's bonuses and speed):
  // the stylesheet moves it under the name there, for every row of that
  // list so they all read the same way. Worked out over the whole list,
  // so a search doesn't flip the layout.
  listEl.classList.toggle("long-right", !!section.renderRight && Object.keys(section.groups).some(function(g){
    return section.groups[g].some(function(name){
      return section.renderRight(name, section.data[name]||{}).filter(Boolean).join(" ").length > 28;
    });
  }));
  var found = findEntries(section, Object.keys(section.groups).filter(function(g){
    return state.activeGroup==="all" || state.activeGroup===g;
  }).map(function(g){ return {label: g, items: section.groups[g]}; }));
  if(found.miss) listEl.appendChild(missBox(section, found));
  var any = false;
  found.groups.forEach(function(g){
    if(!g.items.length) return;
    any = true;
    var label = document.createElement("div");
    label.className = "catalog-group-label";
    label.textContent = g.label;
    listEl.appendChild(label);
    g.items.forEach(function(name){
      listEl.appendChild(renderRow(section, name, section.data[name]||{}));
    });
  });
  // How many, in the search box, while something is typed.
  var shown = found.groups.reduce(function(sum, g){ return sum + g.items.length; }, 0);
  showCount(document.getElementById("catalog-search"), !shown || searchFor(state.query).empty ? null : shown);
  if(!any && !found.miss){
    var empty = document.createElement("div");
    empty.className = "catalog-empty";
    empty.textContent = "No matches.";
    listEl.appendChild(empty);
  }
}

function renderCustomForm(){
  var overlay = document.getElementById("catalog-overlay");
  overlay.classList.remove("custom-mode");
  var section = activeSection();
  var customBody = document.getElementById("catalog-custom-body");
  customBody.innerHTML = "";
  var fab = document.getElementById("catalog-fab");
  fab.classList.toggle("no-custom", !section.renderCustomForm);
  if(section.renderCustomForm){
    section.renderCustomForm(customBody, function(){ overlay.classList.remove("custom-mode"); });
  }
}

/* Open the current section's custom form from code (e.g. an Edit button
   that pre-fills it); the form is rebuilt first so it picks up the data. */
export function showCatalogCustomView(){
  if(!state) return;
  renderCustomForm();
  document.getElementById("catalog-search").blur(); // (behind the form)
  document.getElementById("catalog-overlay").classList.add("custom-mode");
}
/* Rebuild the list, pills and custom form after the section's data
   changed (something was added, edited or deleted). */
export function refreshCatalog(){
  if(!state) return;
  // The category picked can be gone: the last homebrew entry deleted, or
  // the other edition's list.
  if(state.activeGroup!=="all" && !(activeSection().groups || {})[state.activeGroup]) state.activeGroup = "all";
  renderCustomForm();
  renderPills();
  renderList();
}

export function openCatalogPicker(config){
  state = {
    sections: config.sections,
    activeSectionIndex: config.initialSection || 0,
    activeGroup: "all",
    query: ""
  };

  var overlay = document.getElementById("catalog-overlay");
  overlay.classList.remove("custom-mode");

  var searchInput = document.getElementById("catalog-search");
  // (The input is in index.html: dressed up the first time it's shown.)
  if(!searchInput.closest(".search-field")) searchBox(searchInput, {label: "Search this list", count: true,
    first: function(){ return document.querySelector("#catalog-list .catalog-row-left, #catalog-list .search-miss-names button"); }});
  searchInput.value = "";
  searchInput.placeholder = activeSection().searchPlaceholder || "Search…";

  // A control of the caller's beside the search (the Spellbook's edition
  // switch), taken out again when the page closes.
  var header = document.getElementById("catalog-header");
  var stale = header.querySelector(".catalog-header-extra");
  if(stale) stale.remove();
  if(config.headerExtra){
    config.headerExtra.classList.add("catalog-header-extra");
    header.appendChild(config.headerExtra);
  }

  renderSectionTabs();
  renderCustomForm();
  renderPills();
  renderList();
  overlay.classList.add("open");

  function onSearchInput(){ state.query = searchInput.value; renderListFromTop(); }
  function onFab(){ overlay.classList.add("custom-mode"); }
  // Leaving the custom view resets its form, so an Edit that was opened
  // (pre-filled) doesn't linger for the next "+".
  function onCustomBack(){ renderCustomForm(); }
  // Escape closes one thing at a time: an entry's details, a row's menu,
  // then the search, then the page. A form being filled in stays.
  function onKey(e){
    if(e.key!=="Escape" || e.defaultPrevented) return;
    var dialogs = document.querySelectorAll(".rd-backdrop.open");
    if(dialogs.length===1 && dialogs[0].id==="info-modal") document.getElementById("info-modal-close").click();
    if(dialogs.length || document.querySelector("#bottom-sheet.open, #tutorial") || overlay.classList.contains("custom-mode")) return;
    if(document.querySelector(".catalog-row-dropdown.open")) closeRowMenus();
    else if(searchInput.value && !overlay.classList.contains("body-mode")) clearSearch(searchInput);
    else onBack();
  }
  function onBack(){
    overlay.classList.remove("open");
    overlay.classList.remove("custom-mode");
    searchInput.removeEventListener("input", onSearchInput);
    document.removeEventListener("click", closeRowMenus);
    document.removeEventListener("keydown", onKey);
    backBtn.removeEventListener("click", onBack);
    fab.removeEventListener("click", onFab);
    customBackBtn.removeEventListener("click", onCustomBack);
    if(config.headerExtra) config.headerExtra.remove();
    if(config.onClose) config.onClose();
  }

  var backBtn = document.getElementById("catalog-back");
  var fab = document.getElementById("catalog-fab");
  var customBackBtn = document.getElementById("catalog-custom-back");

  searchInput.addEventListener("input", onSearchInput);
  document.addEventListener("click", closeRowMenus);
  document.addEventListener("keydown", onKey);
  backBtn.addEventListener("click", onBack);
  fab.addEventListener("click", onFab);
  customBackBtn.addEventListener("click", onCustomBack);
  // Straight to typing with a keyboard; a phone keeps its own down.
  if(hasKeyboard()) searchInput.focus();
}
