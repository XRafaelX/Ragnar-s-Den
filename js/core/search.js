/* ---------------- Searching by name ----------------
   What every search box in the app matches with, so they all forgive the
   same things: capitals, accents, apostrophes (straight or curly),
   hyphens, spaces and the order of the words. "hunters mark" finds
   Hunter's Mark, "half elf" Half-Elf, "battlemaster" Battle Master.

   searchFor(query) gives the tests for one query:
     empty            nothing typed (every test then says yes)
     rank(names)      how well a name fits, 0 the best, -1 not at all.
                      `names` is the name, or a list with its other names.
     mentions(text)   every word typed starts a word of the text: for the
                      details (a background's skills), when no name fits
     hasWords(text)   every word typed is somewhere in the text: for the
                      boxes that search the whole text (Faith, Features) */

/* Lower case, no accents or apostrophes, and one space for anything else
   that isn't a letter, a number or a plus. Letters of any alphabet stay,
   for homebrew names. "CR 1/4" becomes one word, so "cr 1" isn't CR 10. */
export function plainText(text){
  return String(text==null ? "" : text).toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/δ/g, "d") // (Vaatniδ)
    .replace(/['’‘`´]/g, "")
    .replace(/(\d)\/(\d)/g, "$1~$2").replace(/[^\p{L}\p{N}+~]+/gu, " ").replace(/~/g, "/")
    .replace(/\bcr (\d)/g, "cr$1")
    .trim();
}

/* 0 the whole name (its words in any order), 1 its start, 2 the start of its words, 3 inside a
   word ("ball" in Fireball), -1 no match. */
function rankName(name, typed){
  var n = plainText(name), q = typed.join(" "), joined = typed.join("");
  if(n===q || n.replace(/ /g, "")===joined) return 0;
  if(n.indexOf(q)===0) return 1;
  var words = n.split(" ");
  if(words.length===typed.length && words.slice().sort().join(" ")===typed.slice().sort().join(" ")) return 0;
  if(typed.every(function(w){ return words.some(function(x){ return x.indexOf(w)===0; }); })) return 2;
  // Written as one word or as two: "counter spell", "chainmail".
  if(words.some(function(x, i){ return words.slice(i).join("").indexOf(joined)===0; })) return 2;
  return typed.every(function(w){ return n.indexOf(w)!==-1; }) ? 3 : -1;
}

export function searchFor(query){
  var typed = plainText(query).split(" ").filter(Boolean);
  return {
    empty: !typed.length,
    rank: function(names){
      if(!typed.length) return 0;
      return [].concat(names).reduce(function(best, name){
        var r = rankName(name, typed);
        return r===-1 ? best : best===-1 ? r : Math.min(best, r);
      }, -1);
    },
    mentions: function(text){
      var t = " " + plainText(text) + " ";
      // (A number or a very short word counts only as a whole word.)
      return typed.every(function(w){ return t.indexOf(" " + w + (w.length < 3 || /\d$/.test(w) ? " " : ""))!==-1; });
    },
    hasWords: function(text){
      var t = plainText(text);
      return typed.every(function(w){ return t.indexOf(w)!==-1; });
    }
  };
}

/* Only what matches, the best first. groups: [{label, items}]; rankOf(item)
   is a rank as above. The group holding the best match leads, and groups
   and items that fit equally well keep their order. */
export function bestFirst(groups, rankOf){
  return groups.map(function(g){
    var hits = g.items.map(function(item){ return {item: item, rank: rankOf(item)}; })
      .filter(function(h){ return h.rank!==-1; })
      .sort(function(a, b){ return a.rank - b.rank; });
    return {label: g.label, items: hits.map(function(h){ return h.item; }), best: hits.length ? hits[0].rank : -1};
  }).filter(function(g){ return g.items.length; })
    .sort(function(a, b){ return a.best - b.best; });
}

/* Letters to add, drop, change or swap to turn a into b. */
function edits(a, b){
  var d = [], i, j;
  for(i=0;i<=a.length;i++) d.push([i]);
  for(j=0;j<=b.length;j++) d[0][j] = j;
  for(i=1;i<=a.length;i++) for(j=1;j<=b.length;j++){
    d[i][j] = Math.min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + (a[i-1]===b[j-1] ? 0 : 1));
    if(i>1 && j>1 && a[i-1]===b[j-2] && a[i-2]===b[j-1]) d[i][j] = Math.min(d[i][j], d[i-2][j-2] + 1);
  }
  return d[a.length][b.length];
}
/* How far a typed word is from a name's word, or from its start (still
   typing). Infinity when it's not a slip of the finger: short words must
   be right (four letters may be out of order: "baer"), longer ones may
   have one wrong letter, 8 and up two. */
function letters(w){ return w.split("").sort().join(""); }
function wordGap(w, x){
  if(x.indexOf(w)===0) return 0;
  if(w.length > 3 && /s$/.test(w) && (x===w.slice(0, -1) || x + "es"===w)) return .5; // (zombies, torches)
  if(w.length===4) return letters(w)===letters(x.slice(0, 4)) ? 1 : Infinity;
  var allowed = w.length < 5 ? 0 : w.length < 8 ? 1 : 2, best = Infinity;
  for(var len=w.length-allowed; allowed && len<=w.length+allowed; len++) best = Math.min(best, edits(w, x.slice(0, len)));
  return best <= allowed ? best : Infinity;
}
/* The names nearest to a query no name matches ("magic missle"), at most
   `max` (3), nearest first. Empty when nothing is close. */
export function closestNames(names, query, max){
  var typed = plainText(query).split(" ").filter(Boolean);
  if(!typed.length) return [];
  return names.map(function(name){
    var words = plainText(name).split(" ");
    return {name: name, extra: Math.abs(words.length - typed.length), gap: typed.reduce(function(sum, w){
      return sum + words.reduce(function(best, x){ return Math.min(best, wordGap(w, x)); }, Infinity);
    }, 0)};
  }).filter(function(n){ return n.gap < Infinity; })
    .sort(function(a, b){ return a.gap - b.gap || a.extra - b.extra; })
    .slice(0, max || 3).map(function(n){ return n.name; });
}
