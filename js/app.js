import { state, save, load, allCharacters } from "./core/state.js";
import { uid, escapeHtml } from "./core/helpers.js";
import { exportFullBackup, exportCharacters } from "./ui/export-file.js";
import { setupSidebar } from "./render/sidebar.js";
import { ensureShape } from "./core/character.js";
import { confirmDialog } from "./ui/confirm-modal.js";
import { setupMobileNav, closeSidebarMobile } from "./ui/mobile-nav.js";
import { openWizard } from "./wizard/wizard-core.js";
import { renderAll } from "./render/sheet.js";
import { setupDiceTray } from "./dice/dice.js";
import { setupHomeMenu, openAbout } from "./render/home.js";
import { playAdd, playDelete } from "./ui/sound.js";
import { initTheme, openThemeModal } from "./ui/theme.js";
import { setupAvatarUpload } from "./ui/avatar.js";
import { setupAvatarCropper } from "./ui/avatar-crop.js";
import { setupBackdropUpload } from "./ui/backdrop.js";
import { maybeStartTutorial, startTutorial } from "./ui/tutorial.js";
import { loadCustomSubclasses, importCustomSubclasses } from "./core/custom-subclasses.js";
import { loadHomebrew, importHomebrew } from "./core/custom-homebrew.js";
import { loadCustomFeatures, importCustom } from "./core/custom-features.js";
import { loadCustomItems, importCustomItems } from "./core/custom-items.js";
import { loadCustomMonsters, importCustomMonsters } from "./core/custom-monsters.js";
import { loadCustomSpells, importCustomSpells } from "./core/custom-spells.js";
import { loadEncounters, importEncounters } from "./core/encounters.js";
import { loadDungeons, importDungeons } from "./core/dungeons.js";
import { setupDungeonSync } from "./core/dungeon-sync.js";
import { saveImagesFromDataUrls } from "./core/map-images.js";
import { APP_VERSION } from "./version.js";
import { setupUpdates } from "./ui/update-prompt.js";
import { applyPrivateContent } from "./core/private-content.js";
import { setupPrivateEgg } from "./ui/private-egg.js";
import { askToKeepData, isInstalled, keepDataNote } from "./core/keep-data.js";
import { lastBackupText, storageUsed, storageNote } from "./core/backup-status.js";
import { setupBackupReminder } from "./ui/backup-reminder.js";
import { setupSaveErrors } from "./ui/save-error.js";
import { setupNumberFields } from "./ui/number-fields.js";
import { loadPictures } from "./core/picture-store.js";

/* ---------------- Top-level actions ---------------- */
export function setupTopLevel(){
  document.getElementById("app-version").textContent = " · v" + APP_VERSION;
  document.getElementById("credits-link").addEventListener("click", function(){
    closeSidebarMobile();
    openAbout(true);
  });
  document.getElementById("new-char-btn").addEventListener("click", openWizard);
  setupSidebar();
  document.getElementById("theme-btn").addEventListener("click", openThemeModal);
  document.getElementById("tutorial-btn").addEventListener("click", function(){
    // The tour points at the home screen, so go there and close the
    // mobile menu first, otherwise its targets would be hidden.
    state.activeId = null;
    renderAll();
    closeSidebarMobile();
    startTutorial();
  });

  function goHome(){
    if(!state.activeId) return;
    state.activeId = null;
    renderAll();
    closeSidebarMobile();
  }
  document.getElementById("tb-title").addEventListener("click", goHome);
  document.getElementById("sidebar-home-link").addEventListener("click", goHome);

  /* --- Data modal (import / export) --- */
  var dataModal = document.getElementById("data-modal");
  var dataTitle = document.getElementById("data-modal-title");
  var dataOptions = dataModal.querySelector(".data-modal-options");
  var dataPick = document.getElementById("data-pick");
  function showDataOptions(){
    dataTitle.textContent = "Import & Export";
    dataOptions.hidden = false;
    dataPick.hidden = true;
  }
  /* Opening the window is a good moment to ask the browser to keep the
     data (Firefox asks the player), and the line under the options says
     how it answered. */
  var keepNote = document.getElementById("data-keep-note");
  function showKeepNote(){
    askToKeepData().then(function(kept){
      keepNote.textContent = keepDataNote(kept, isInstalled());
      keepNote.classList.toggle("kept", kept === true);
      keepNote.hidden = false;
    });
  }
  /* When the last backup was saved and how much space the data takes. */
  var spaceLine = document.getElementById("data-space-line");
  function showStatusNote(){
    var space = storageNote(storageUsed());
    document.getElementById("data-backup-line").textContent = lastBackupText() + ".";
    spaceLine.textContent = space.text;
    spaceLine.classList.toggle("warn", space.warn);
  }
  function openDataModal(){
    showDataOptions();
    document.getElementById("data-export-pick-btn").disabled = !state.characters.length;
    showStatusNote();
    showKeepNote();
    dataModal.classList.add("open");
  }
  function closeDataModal(){ dataModal.classList.remove("open"); }
  document.getElementById("data-btn").addEventListener("click", openDataModal);
  document.getElementById("data-modal-close").addEventListener("click", closeDataModal);
  dataModal.addEventListener("click", function(e){ if(e.target === dataModal) closeDataModal(); });

  document.getElementById("data-export-btn").addEventListener("click", function(){
    closeDataModal();
    exportFullBackup();
  });

  /* Export characters: tick the ones to save. The file is a normal
     backup (Import backup reads it) holding just those characters and
     the homebrew they use. */
  var pickList = document.getElementById("data-pick-list");
  var pickAll = document.getElementById("data-pick-all");
  var pickExport = document.getElementById("data-pick-export");
  var picked = {};
  function pickedChars(){ return state.characters.filter(function(c){ return picked[c.id]; }); }
  function syncPick(){
    var n = pickedChars().length;
    pickAll.checked = n===state.characters.length;
    pickAll.indeterminate = n>0 && n<state.characters.length;
    pickExport.disabled = !n;
    pickExport.textContent = n ? "Export "+n+" character"+(n>1 ? "s" : "") : "Export";
    pickList.querySelectorAll(".data-pick-row").forEach(function(row){
      var on = !!picked[row.dataset.id];
      row.classList.toggle("on", on);
      row.querySelector(".chk").checked = on;
    });
  }
  document.getElementById("data-export-pick-btn").addEventListener("click", function(){
    picked = {};
    if(state.activeId) picked[state.activeId] = true;
    pickList.innerHTML = "";
    state.characters.forEach(function(c){
      var row = document.createElement("label");
      row.className = "char-picker-row data-pick-row";
      row.dataset.id = c.id;
      var clsText = (c.classes||[]).map(function(cl){ return (cl.name||"?")+" "+(cl.level||1); }).join(" / ");
      row.innerHTML =
        '<input type="checkbox" class="chk">'+
        '<span><span class="cpr-name">'+escapeHtml(c.name||"Unnamed")+'</span>'+
        '<span class="cpr-meta">'+escapeHtml([c.race, clsText].filter(Boolean).join(" · "))+'</span></span>';
      row.querySelector(".chk").addEventListener("change", function(e){
        if(e.target.checked) picked[c.id] = true; else delete picked[c.id];
        syncPick();
      });
      pickList.appendChild(row);
    });
    dataTitle.textContent = "Export characters";
    dataOptions.hidden = true;
    dataPick.hidden = false;
    syncPick();
  });
  pickAll.addEventListener("change", function(){
    picked = {};
    if(pickAll.checked) state.characters.forEach(function(c){ picked[c.id] = true; });
    syncPick();
  });
  document.getElementById("data-pick-back").addEventListener("click", showDataOptions);
  pickExport.addEventListener("click", function(){
    var chars = pickedChars();
    if(!chars.length) return;
    closeDataModal();
    exportCharacters(chars);
  });

  document.getElementById("data-import-btn").addEventListener("click", function(){
    closeDataModal();
    document.getElementById("import-file").click();
  });
  document.getElementById("import-file").addEventListener("change", function(e){
    var file = e.target.files[0];
    if(!file) return;
    var reader = new FileReader();
    reader.onload = function(){
      try{
        var parsed = JSON.parse(reader.result);
        var data = Array.isArray(parsed) ? parsed : parsed && parsed.characters;
        var homebrew = !Array.isArray(parsed) && parsed && Array.isArray(parsed.customSubclasses) ? parsed.customSubclasses : [];
        var races = !Array.isArray(parsed) && parsed && Array.isArray(parsed.customRaces) ? parsed.customRaces : [];
        var backgrounds = !Array.isArray(parsed) && parsed && Array.isArray(parsed.customBackgrounds) ? parsed.customBackgrounds : [];
        var features = !Array.isArray(parsed) && parsed && Array.isArray(parsed.customFeatures) ? parsed.customFeatures : [];
        var feats = !Array.isArray(parsed) && parsed && Array.isArray(parsed.customFeats) ? parsed.customFeats : [];
        var weapons = !Array.isArray(parsed) && parsed && Array.isArray(parsed.customWeapons) ? parsed.customWeapons : [];
        var armor = !Array.isArray(parsed) && parsed && Array.isArray(parsed.customArmor) ? parsed.customArmor : [];
        var monsters = !Array.isArray(parsed) && parsed && Array.isArray(parsed.customMonsters) ? parsed.customMonsters : [];
        var spells = !Array.isArray(parsed) && parsed && Array.isArray(parsed.customSpells) ? parsed.customSpells : [];
        var encounters = !Array.isArray(parsed) && parsed && Array.isArray(parsed.encounters) ? parsed.encounters : [];
        var dungeons = !Array.isArray(parsed) && parsed && Array.isArray(parsed.dungeons) ? parsed.dungeons : [];
        var dungeonImages = !Array.isArray(parsed) && parsed && parsed.dungeonImages && typeof parsed.dungeonImages === "object" ? parsed.dungeonImages : {};
        var extras = [];
        if(homebrew.length) extras.push(homebrew.length+" custom subclass(es)");
        if(races.length) extras.push(races.length+" custom race(s)");
        if(backgrounds.length) extras.push(backgrounds.length+" custom background(s)");
        if(feats.length) extras.push(feats.length+" custom feat(s)");
        if(features.length) extras.push(features.length+" custom feature(s)");
        if(weapons.length) extras.push(weapons.length+" custom weapon(s)");
        if(armor.length) extras.push(armor.length+" custom armor");
        if(monsters.length) extras.push(monsters.length+" custom monster(s)");
        if(spells.length) extras.push(spells.length+" custom spell(s)");
        if(encounters.length) extras.push(encounters.length+" encounter(s)");
        if(dungeons.length) extras.push(dungeons.length+" dungeon map(s)");
        if(!Array.isArray(data)) throw new Error("Invalid format");
        // Shape every character now, on copies, so a broken entry rejects
        // the file before anything is imported.
        data = data.map(function(entry){
          if(!entry || typeof entry!=="object" || Array.isArray(entry)) throw new Error("Invalid character");
          var c = ensureShape(JSON.parse(JSON.stringify(entry)));
          c.id = uid(); // avoid collisions
          return c;
        });
        confirmDialog(
          "Import backup?",
          "This will add "+data.length+" character(s)"+(extras.length ? " and "+extras.join(", ") : "")+" from the backup file to your current vault. Existing characters are kept.",
          function(){
            // Subclasses first, so imported characters find theirs.
            importCustomSubclasses(homebrew);
            importHomebrew("race", races);
            importHomebrew("background", backgrounds);
            // Feats and features get new ids here: relink the characters' copies.
            var featIds = importCustom("feat", feats), featureIds = importCustom("feature", features);
            var weaponIds = importCustomItems("weapon", weapons), armorIds = importCustomItems("armor", armor);
            importCustomMonsters(monsters);
            var spellIds = importCustomSpells(spells);
            importEncounters(encounters);
            saveImagesFromDataUrls(dungeonImages);
            importDungeons(dungeons);
            data.forEach(function(c){
              c.feats.forEach(function(f){ if(f.homebrewId) f.homebrewId = featIds[f.homebrewId] || null; });
              c.features.forEach(function(f){ if(f.homebrewId) f.homebrewId = featureIds[f.homebrewId] || null; });
              c.inventory.forEach(function(i){
                if(i.homebrewId) i.homebrewId = (i.type==="armor" ? armorIds : weaponIds)[i.homebrewId] || null;
              });
              c.spells.forEach(function(sp){ if(sp.homebrewId) sp.homebrewId = spellIds[sp.homebrewId] || null; });
              state.characters.push(c);
            });
            // An imported character using hidden private content is set aside.
            applyPrivateContent();
            save();
            askToKeepData();
            renderAll();
            playAdd();
          }
        );
      }catch(err){
        alert("That file doesn't look like a valid Ragnar's Den backup.");
      }
      document.getElementById("import-file").value = "";
    };
    reader.readAsText(file);
  });
}

/* ---------------- Duplicate character ---------------- */
/* Opened from the identity card's ⋮ menu. Adds a full copy right after
   the original and opens it, so the copy can be edited without touching
   the source. */
export function duplicateCharacter(c){
  var copy = ensureShape(JSON.parse(JSON.stringify(c)));
  copy.id = uid();
  copy.name = (c.name || "Unnamed") + " (copy)";
  var at = state.characters.findIndex(function(x){ return x.id===c.id; });
  state.characters.splice(at + 1, 0, copy);
  state.activeId = copy.id;
  state.activeTab = "vitals";
  save();
  renderAll();
  playAdd();
}

/* ---------------- Delete character ---------------- */
/* Opened from the identity card's ⋮ menu. */
export function confirmDeleteCharacter(c){
  confirmDialog("Delete "+(c.name||"this character")+"?", "This cannot be undone. Consider exporting a backup first.", function(){
    state.characters = state.characters.filter(function(x){ return x.id!==c.id; });
    state.activeId = state.characters.length ? state.characters[0].id : null;
    if(state.activeId) state.activeTab = "vitals";
    save();
    renderAll();
    playDelete();
  });
}

/* ---------------- Init ---------------- */
export function init(){
  // First, so a save that fails while the app starts is told too.
  setupSaveErrors();
  initTheme();
  load();
  loadCustomSubclasses();
  loadHomebrew();
  loadCustomFeatures();
  loadCustomItems();
  loadCustomMonsters();
  loadCustomSpells();
  loadEncounters();
  loadDungeons();
  setupDungeonSync();
  state.characters.forEach(ensureShape);
  // Michael's private content hidden or shown as this device chose (after
  // shaping, so characters set aside are shaped too).
  applyPrivateContent();
  setupTopLevel();
  setupDiceTray();
  setupNumberFields();
  setupPrivateEgg();
  setupMobileNav();
  setupHomeMenu();
  setupAvatarUpload();
  setupAvatarCropper();
  setupBackdropUpload();
  renderAll();
  // Photos, banners and companion pictures come from the browser's
  // database a moment later (older saves' pictures move there now).
  loadPictures(allCharacters, save).then(function(changed){ if(changed) renderAll(); });
  maybeStartTutorial(allCharacters().length > 0);
  // An installed app is kept without a question (Chrome, Safari), so it
  // asks at once rather than waiting for the player to do something.
  if(isInstalled() && allCharacters().length) askToKeepData();
  setupBackupReminder();

  setupUpdates();
}

document.addEventListener("DOMContentLoaded", init);
