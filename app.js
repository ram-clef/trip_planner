const KEY = "trailmate.v1";
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

const GROUPS = {Individual:"🧍", Couple:"🫶", Family:"👨‍👩‍👧", Friends:"🤝", Others:"👥"};
const AGES = ["Adult","Child","Senior"];
const THEMES = Object.keys(SCENES);
const FIELDS = ["title","from","to","start","end","notes","group","sosName","sosPhone","fromCoords","toCoords"];
const emptyTrip = () => Object.fromEntries(FIELDS.map(k => [k, ""]));
const makeCat = ([name, items], owner = "") => ({id:uid(), name, owner, open:true, items:items.map(([n,q]) => ({id:uid(), name:n, qty:q, done:false}))});
const blank = () => ({trip:emptyTrip(), theme:"city", members:[], categories:[], journey:[], activities:[], spending:emptySpending()});
const NOTE_FIELDS = ["place","date","time","location","description","latitude","longitude"];
const isPhoto = value => typeof value === "string" && /^data:image\/(jpeg|png|webp|gif);base64,[a-z\d+/]+=*$/i.test(value);
const activityKey = title => title.trim().replace(/\s+/g, " ").toLowerCase();
function activityLink(value) {
  try {
    const url = new URL(value);
    return ["http:","https:"].includes(url.protocol) ? url.href : "";
  } catch (_) { return ""; }
}
function personalLists(m, theme) {
  const lists = theme === "snow" ? SNOW_LIST : [...GENERAL_LIST, ...(TYPE_EXTRAS[theme] ? [TYPE_EXTRAS[theme]] : [])];
  return [...lists, ...(AGE_EXTRAS[m.age] ? [AGE_EXTRAS[m.age]] : [])].map(c => makeCat(c, m.id));
}

// Validate anything read from storage or an imported file.
function clean(d) {
  if (!d || !d.trip || !Array.isArray(d.categories)) throw new Error("Invalid data");
  const s = v => typeof v === "string" ? v : "";
  const trip = {};
  for (const k of FIELDS) trip[k] = s(d.trip[k]);
  if (!GROUPS[trip.group]) trip.group = "";
  const ids = new Map();
  const members = (trip.group && Array.isArray(d.members) ? d.members : []).map(m => {
    const id = uid(); ids.set(m.id, id);
    return {id, name:s(m.name) || "Traveller", age:AGES.includes(m.age) ? m.age : "Adult"};
  });
  // Data saved by the first version had a single traveller name and no group.
  const oldName = s(d.trip.name);
  const stopIds = new Map();
  const sourceStops = (Array.isArray(d.journey) ? d.journey : []).filter(n => n && s(n.place).trim());
  if (!d.manualOrder) sourceStops.sort((a,b) => (a.date ? a.date + s(a.time) : "9999").localeCompare(b.date ? b.date + s(b.time) : "9999"));
  const journey = sourceStops.map(n => {
    const id = uid();
    stopIds.set(n.id, id);
    return {id, ...Object.fromEntries(NOTE_FIELDS.map(k => [k, s(n[k])])),
    photos:(Array.isArray(n.photos) ? n.photos : []).filter(isPhoto), routeStop:n.routeStop !== false
  };});
  const activityNames = new Set();
  const activities = (Array.isArray(d.activities) ? d.activities : []).flatMap(a => {
    const title = s(a?.title).trim(), key = activityKey(title);
    if (!title || activityNames.has(key)) return [];
    activityNames.add(key);
    const links = [...new Set((Array.isArray(a.links) ? a.links : []).map(activityLink).filter(Boolean))];
    const placeId = ["start","end"].includes(a.placeId) ? a.placeId : a.placeId && stopIds.get(a.placeId) || "";
    return [{id:uid(), title, description:s(a.description), links, done:!!a.done, placeId}];
  });
  return {trip, members, journey, manualOrder:true, activities, spending:cleanSpending(d.spending), skipped:!!d.skipped, oldName:members.length ? "" : oldName || s(d.oldName), theme:THEMES.includes(d.theme) ? d.theme : "city",
    categories:d.categories.map(c => ({id:uid(), name:s(c.name) || "Untitled", owner:ids.get(c.owner) || "", open:c.open !== false,
      items:(Array.isArray(c.items) ? c.items : []).map(i => ({id:uid(), name:s(i.name) || "Item", qty:s(i.qty) || "1", done:!!i.done}))}))};
}
const hadData = (() => { try { return !!localStorage.getItem(KEY); } catch (_) { return false; } })();
let savedTrips = [];
function load() {
  savedTrips = [];
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const data = JSON.parse(raw);
      const active = clean(data);
      savedTrips = Array.isArray(data.savedTrips) ? data.savedTrips.filter(entry => entry?.trip) : [];
      return active;
    }
  }
  catch (e) { try { localStorage.setItem(KEY + ".broken", localStorage.getItem(KEY)); } catch (_) {} }
  return blank();
}
let state = load(), filter = "all", query = "", person = "all";
const isGroup = () => state.members.length > 1;
const ownerName = id => (state.members.find(m => m.id === id) || {}).name || "Shared";
// "all" shows everything, "shared" only shared lists, a member shows own plus shared lists.
const visibleCats = () => state.categories.filter(c => !isGroup() || person === "all" || (person === "shared" ? !c.owner : !c.owner || c.owner === person));
function save(next = state, trips = savedTrips) {
  try { localStorage.setItem(KEY, JSON.stringify({...next,savedTrips:trips})); savedTrips = trips; return true; }
  catch (e) { toast("Could not save. Browser storage is blocked or full."); return false; }
}
let toastTimer;
function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2600); }

const fmt = d => d ? new Date(d + "T00:00:00").toLocaleDateString("en-GB", {day:"numeric", month:"short", year:"numeric"}) : "";
const dates = () => [fmt(state.trip.start), fmt(state.trip.end)].filter(Boolean).join(" – ");

function renderHero() {
  const t = state.trip;
  $("#heroTitle").textContent = t.title || "My Trip";
  $("#heroRoute").textContent = (t.from || t.to) ? `📍 ${t.from || "—"} → ${t.to || "—"}` : "Add your route in the Trip tab";
  const n = state.members.length;
  $("#heroGroup").textContent = n ? `${GROUPS[t.group]} ${t.group} · ${n} traveller${n > 1 ? "s" : ""}: ${state.members.map(m => m.name).join(", ")}` : "";
  $("#heroDates").textContent = dates() && "📅 " + dates();
  let c = "";
  if (t.start) {
    const today = new Date(); today.setHours(0,0,0,0);
    const diff = s => Math.round((new Date(s + "T00:00:00") - today) / 864e5);
    const a = diff(t.start), b = diff(t.end || t.start);
    c = a > 0 ? `⏳ ${a} day${a > 1 ? "s" : ""} to go` : b >= 0 ? "🎉 Trip in progress" : "✔ Trip completed";
  }
  $("#countdown").textContent = c;
  document.title = (t.title || "My Trip") + " · TrailMate";
}
function setLook(theme) {
  const s = SCENES[theme];
  if (document.body.dataset.theme === theme && $("#scene").childElementCount) return;
  document.body.dataset.theme = theme;
  $("#scene").innerHTML = s.art;
  $("#brandIcon").textContent = s.icon;
  $("#tagline").textContent = s.tag;
  const [glyph, count] = s.fx;
  $("#fx").innerHTML = Array.from({length:count}, (_, i) => `<i style="left:${(i * 37 + 7) % 100}%;top:${(i * 23) % 60}%;font-size:${theme === "hills" ? 34 + i * 6 : 10 + (i % 4) * 4}px;animation-delay:-${(i * 1.7) % 12}s;animation-duration:${theme === "hills" ? 30 + i * 8 : 8 + (i % 5) * 2}s">${glyph}</i>`).join("");
  paintBar();
}
function applyTheme() {
  setLook(state.theme);
  $$(".themes [data-th]").forEach(b => { const on = b.dataset.th === state.theme; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  renderTips();
  renderJourney();
}
function paintBar() { $('meta[name="theme-color"]').content = getComputedStyle(document.body).getPropertyValue("--h1").trim(); }
// Light or dark is a per-device preference, separate from the trip.
const MODE_KEY = "trailmate.mode", darkQuery = matchMedia("(prefers-color-scheme: dark)");
let mode = "auto";
try { const m = localStorage.getItem(MODE_KEY); if (m === "light" || m === "dark") mode = m; } catch (_) {}
function applyMode() {
  const dark = mode === "dark" || (mode === "auto" && darkQuery.matches);
  document.body.dataset.mode = dark ? "dark" : "light";
  $("#modeBtn").setAttribute("aria-checked", String(dark));
  $$("[data-mode-set]").forEach(b => b.classList.toggle("on", b.dataset.modeSet === mode));
  paintBar();
}
function setMode(m) { mode = m; try { localStorage.setItem(MODE_KEY, m); } catch (_) {} applyMode(); }
$("#modeBtn").onclick = () => setMode(document.body.dataset.mode === "dark" ? "light" : "dark");
$$("[data-mode-set]").forEach(b => b.onclick = () => setMode(b.dataset.modeSet));
darkQuery.addEventListener("change", applyMode);
function renderTips() {
  const destination = SCENES[state.theme];
  const advice = THEME_SAFETY[state.theme];
  const winter = state.theme === "snow", t = state.trip;
  const own = t.sosPhone.trim() ? `<a href="tel:${esc(t.sosPhone.replace(/[^+\d]/g, ""))}"><b>${esc(t.sosPhone)}</b>${esc(t.sosName || "My emergency contact")}</a>` : "";
  $("#tab-tips").innerHTML = `<section class="card" id="destinationSafety"><h2>${destination.icon} ${esc(destination.name)} safety</h2><ul>${advice.map(t=>`<li>${esc(t)}</li>`).join("")}</ul></section><div class="card"><h3>🚨 Emergency numbers</h3><div class="sos">${own}${
    SOS.map(([num,label]) => `<a href="tel:${num}"><b>${num}</b>${label}</a>`).join("")
  }</div><p class="muted">The preset numbers are for India. Elsewhere, check the local numbers. Add your own contact in the Trip tab.</p></div>` +
  [...(GROUP_TIPS[state.trip.group] ? [GROUP_TIPS[state.trip.group]] : []), ...TIPS.filter(s => winter || !s.winter)].map((s,i) => `<details class="card"${i ? "" : " open"}><summary>${s.t}</summary><ul>${s.l.map(x => `<li>${x}</li>`).join("")}</ul></details>`).join("") +
  `<p class="muted">General guidance only, not medical or financial advice.</p>`;
}
function renderPeople() {
  if (person !== "all" && person !== "shared" && !state.members.some(m => m.id === person)) person = "all";
  if (!isGroup()) person = "all";
  const count = list => { const i = list.flatMap(c => c.items); return `${i.filter(x => x.done).length}/${i.length}`; };
  const chip = (id, label, list) => `<button class="chip ${person === id ? "on" : ""}" data-person="${id}">${esc(label)} <small>${count(list)}</small></button>`;
  $("#people").hidden = !isGroup();
  $("#people").innerHTML = isGroup() ? chip("all", "Everyone", state.categories) + state.members.map(m => chip(m.id, m.name, state.categories.filter(c => c.owner === m.id))).join("") + chip("shared", "Shared", state.categories.filter(c => !c.owner)) : "";
  const sel = $("#catOwner");
  sel.hidden = !isGroup();
  sel.innerHTML = `<option value="">For: Shared</option>` + (isGroup() ? state.members.map(m => `<option value="${m.id}">For: ${esc(m.name)}</option>`).join("") : "");
  sel.value = state.members.some(m => m.id === person) ? person : "";
}
function renderMembers() {
  $("#memberList").innerHTML = state.members.length ? `<p>${GROUPS[state.trip.group]} <strong>${state.trip.group}</strong></p><ul>${state.members.map(m => `<li>${esc(m.name)} <span class="muted">(${m.age})</span></li>`).join("")}</ul>` : `<p class="muted">No travellers added yet.</p>`;
}
function renderList() {
  renderPeople();
  const cats = visibleCats(), all = cats.flatMap(c => c.items), done = all.filter(i => i.done).length;
  const pct = all.length ? Math.round(done / all.length * 100) : 0;
  $("#progressText").textContent = `${done} of ${all.length} completed (${pct}%)`;
  $("#progressBar").style.width = pct + "%";
  const narrowed = filter !== "all" || query;
  const html = cats.map((c, idx) => {
    const items = c.items.filter(i => (filter === "all" || (filter === "done") === i.done) && i.name.toLowerCase().includes(query));
    if (narrowed && !items.length) return "";
    const open = c.open || !!query;
    return `<div class="card" data-cat="${c.id}">
      <div class="cathead">
        <button class="toggle" data-act="toggle" aria-expanded="${open}">${open ? "▾" : "▸"} ${esc(c.name)}${isGroup() ? ` <span class="owner">${esc(ownerName(c.owner))}</span>` : ""}</button>
        <span class="count">${c.items.filter(i => i.done).length}/${c.items.length}</span>
        <button class="icon" data-act="up" aria-label="Move category up" ${idx ? "" : "disabled"}>↑</button>
        <button class="icon" data-act="editCat" aria-label="Rename category">✏️</button>
        <button class="icon" data-act="delCat" aria-label="Delete category">🗑️</button>
      </div>
      ${open ? `<ul class="items">${items.map(i => `<li class="${i.done ? "done" : ""}" data-item="${i.id}">
        <input type="checkbox" id="c${i.id}" ${i.done ? "checked" : ""}>
        <div class="info"><label class="nm" for="c${i.id}">${esc(i.name)}</label>
        <div class="meta"><span class="qty">Qty: ${esc(i.qty)}</span><span class="status">${i.done ? "Completed" : "Pending"}</span></div></div>
        <button class="icon" data-act="editItem" aria-label="Edit item">✏️</button>
        <button class="icon" data-act="delItem" aria-label="Delete item">🗑️</button></li>`).join("")}</ul>
      <form class="add"><input class="n" placeholder="Add item" maxlength="120" required aria-label="Item name"><input class="q" placeholder="Qty" maxlength="20" aria-label="Quantity"><button class="btn primary" aria-label="Add item">+</button></form>` : ""}
    </div>`;
  }).join("");
  $("#categories").innerHTML = html || `<p class="card muted">${narrowed ? "No matching items." : "No categories yet. Create your first one above."}</p>`;
}
function fillForm() { const f = $("#tripForm"); for (const k in state.trip) if (f.elements[k]) f.elements[k].value = state.trip[k]; }
function renderAll() { fillForm(); renderHero(); applyTheme(); applyMode(); renderMembers(); renderList(); renderActivities(); renderOverview(); }

// Small in-page dialog for edit and confirm actions.
function ask(title, fields, okText = "Save", message = "") {
  return new Promise(resolve => {
    const d = $("#dlg");
    $("#dlgTitle").textContent = title;
    $("#dlgOk").textContent = okText;
    $("#dlgBody").innerHTML = (message ? `<p>${esc(message)}</p>` : "") + fields.map(f => `<label>${f.label}<input name="${f.key}" value="${esc(f.value)}" maxlength="120" required></label>`).join("");
    d.returnValue = "";
    d.onclose = () => resolve(d.returnValue === "ok" ? Object.fromEntries(new FormData($("#dlgForm"))) : null);
    d.showModal();
  });
}
$("#dlgCancel").onclick = () => $("#dlg").close();

$("#catForm").onsubmit = e => {
  e.preventDefault();
  const name = $("#catName").value.trim(); if (!name) return;
  const added = {id:uid(), name, owner:isGroup() ? $("#catOwner").value : "", open:true, items:[]};
  state.categories.push(added);
  if (person !== "all" && added.owner && added.owner !== person) person = added.owner;
  if (person === "shared" && added.owner) person = "all";
  $("#catName").value = ""; filter = "all"; query = ""; $("#search").value = ""; syncChips();
  save(); renderList();
  $(`[data-cat="${added.id}"]`).scrollIntoView({behavior:"smooth", block:"center"});
};
const box = $("#categories");
const find = el => {
  const c = state.categories.find(c => c.id === el.closest("[data-cat]").dataset.cat);
  const li = el.closest("[data-item]");
  return {c, i:li && c.items.find(i => i.id === li.dataset.item)};
};
box.addEventListener("change", e => {
  if (e.target.type !== "checkbox") return;
  find(e.target).i.done = e.target.checked; save(); renderList();
});
box.addEventListener("submit", e => {
  e.preventDefault();
  const {c} = find(e.target), name = e.target.querySelector(".n").value.trim();
  if (!name) return;
  c.items.push({id:uid(), name, qty:e.target.querySelector(".q").value.trim() || "1", done:false});
  filter = "all"; query = ""; $("#search").value = ""; syncChips(); save(); renderList();
  box.querySelector(`[data-cat="${c.id}"] .n`).focus();
});
box.addEventListener("click", async e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const {c, i} = find(b), a = b.dataset.act;
  if (a === "toggle") c.open = !c.open;
  if (a === "up") { const v = visibleCats(), prev = v[v.indexOf(c) - 1]; if (prev) { const L = state.categories, x = L.indexOf(c), y = L.indexOf(prev); [L[x], L[y]] = [L[y], L[x]]; } }
  if (a === "editCat") { const r = await ask("Rename category", [{key:"name", label:"Category name", value:c.name}]); if (!r || !r.name.trim()) return; c.name = r.name.trim(); }
  if (a === "editItem") { const r = await ask("Edit item", [{key:"name", label:"Item name", value:i.name}, {key:"qty", label:"Quantity", value:i.qty}]); if (!r || !r.name.trim()) return; i.name = r.name.trim(); i.qty = r.qty.trim() || "1"; }
  if (a === "delCat") { if (!await ask("Delete category?", [], "Delete", `"${c.name}" and its ${c.items.length} item(s) will be removed.`)) return; state.categories = state.categories.filter(x => x !== c); }
  if (a === "delItem") { if (!await ask("Delete item?", [], "Delete", i.name)) return; c.items = c.items.filter(x => x !== i); }
  save(); renderList();
});

function syncChips() { $$("[data-filter]").forEach(b => b.classList.toggle("on", b.dataset.filter === filter)); }
$$("[data-filter]").forEach(b => b.onclick = () => { filter = b.dataset.filter; syncChips(); renderList(); });
$("#search").oninput = e => { query = e.target.value.trim().toLowerCase(); renderList(); };
$("#people").onclick = e => { const b = e.target.closest("[data-person]"); if (b) { person = b.dataset.person; renderList(); } };
function openTab(name) {
  $("#tab-profile").hidden = name !== "profile";
  if (name === "trip") { renderOverview(); renderLiveHome(); }
  if (name === "profile") renderProfile();
  $$("[data-tab]").forEach(x => { const on = x.dataset.tab === name; x.setAttribute("aria-selected", on); $("#tab-" + x.dataset.tab).hidden = !on; });
}
$("#headerProfile").onclick = () => { openTab("profile"); $(".tabs").scrollIntoView({block:"start"}); };
$$("[data-tab]").forEach(b => b.onclick = () => openTab(b.dataset.tab));
$$("[data-trip-link]").forEach(button => button.onclick = () => {
  const tab = $(`[data-tab="${button.dataset.tripLink}"]`);
  tab.click();
  tab.focus();
  if (button.classList.contains("hero-journey")) tab.closest("nav").scrollIntoView({block:"start"});
});
$("#tripForm").onsubmit = e => e.preventDefault();
$("#tripForm").oninput = e => {
  queueMicrotask(renderLiveHome);
  state.trip[e.target.name] = e.target.value;
  const f = $("#tripForm").elements;
  $("#saved").textContent = f.start.value && f.end.value && f.end.value < f.start.value ? "⚠ End date is before start date." : "Saved ✓";
  save(); renderHero(); if (e.target.name.startsWith("sos")) renderTips();
  if (["from","to","fromCoords","toCoords"].includes(e.target.name)) { renderJourney(); renderActivities(); }
};
const tileFace = s => `<b>${s.icon}</b>${s.name}`;
$(".themes").innerHTML = Object.entries(SCENES).map(([k, s]) => `<button type="button" class="tile" data-th="${k}">${tileFace(s)}</button>`).join("");
$("#themeTiles").innerHTML = Object.entries(SCENES).map(([k, s]) => `<label class="tilepick"><input type="radio" name="theme" value="${k}"><span class="tile">${tileFace(s)}</span></label>`).join("");
$$("[data-th]").forEach(b => b.onclick = () => { state.theme = b.dataset.th; save(); applyTheme(); });

function download(blob, name) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
const fileBase = () => (state.trip.title || "trip").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "trip";
$("#exportBtn").onclick = () => download(new Blob([JSON.stringify(state, null, 2)], {type:"application/json"}), fileBase() + "-backup.json");
$("#importFile").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  try {
    const next = clean(JSON.parse(await f.text()));
    if (!await ask("Import backup?", [], "Import", "This replaces the current trip.")) return;
    if (!save(next)) return;
    state = next; renderAll(); toast("Backup imported");
  } catch (_) { toast("That file is not a valid backup."); }
};
$("#uncheckBtn").onclick = async () => { if (!await ask("Untick all items?", [], "Untick")) return; state.categories.forEach(c => c.items.forEach(i => i.done = false)); save(); renderList(); toast("All items unticked"); };

// ---------- Planning form ----------
const pf = $("#planForm");
let planMode = "new", draft = [];
let returnTab = "list";
$("#groupTypes").innerHTML = Object.entries(GROUPS).map(([g, icon]) => `<label class="pick"><input type="radio" name="group" value="${g}"><span>${icon} ${g}</span></label>`).join("");
const groupSize = () => { const g = pf.elements.group.value; return g === "Individual" ? 1 : g === "Couple" ? 2 : Math.min(15, Math.max(2, parseInt(pf.elements.count.value, 10) || 2)); };
function readRows() {
  $$("#memberRows .member").forEach((r, i) => draft[i] = {id:r.dataset.id, name:r.querySelector("input").value, age:r.querySelector("select").value});
}
function drawRows() {
  const g = pf.elements.group.value, n = groupSize();
  $("#countWrap").hidden = g === "Individual" || g === "Couple";
  while (draft.length < n) draft.push({id:uid(), name:"", age:"Adult"});
  $("#memberRows").innerHTML = draft.slice(0, n).map((m, i) => {
    const label = i === 0 ? "Your name" : g === "Couple" ? "Partner's name" : `Member ${i + 1} name`;
    return `<div class="member" data-id="${m.id}"><label>${label}<input value="${esc(m.name)}" maxlength="40" ${i === 0 ? "required" : ""} placeholder="${i ? "Member " + (i + 1) : "Name"}"></label><label>Age group<select>${AGES.map(a => `<option ${a === m.age ? "selected" : ""}>${a}</option>`).join("")}</select></label></div>`;
  }).join("");
}
function openPlanner(mode) {
  planMode = mode;
  returnTab = $(".tabs [aria-selected='true']")?.dataset.tab || "profile";
  const src = mode === "new" ? emptyTrip() : mode === "carry" ? {...emptyTrip(), from:state.trip.from} : state.trip;
  const first = mode === "first";
  pf.reset();
  for (const k of ["from","to","start","end","title"]) pf.elements[k].value = src[k];
  pf.elements.theme.value = mode === "new" || (first && !hadData) ? "city" : state.theme;
  pf.elements.end.min = src.start;
  pf.elements.group.value = (mode !== "new" && state.trip.group) || "Individual";
  draft = mode !== "new" && state.members.length ? state.members.map(m => ({...m})) : [{id:uid(), name:mode === "new" ? "" : state.oldName || "", age:"Adult"}];
  pf.elements.count.value = Math.max(2, draft.length > 1 ? draft.length : 4);
  $("#suggestWrap").hidden = mode === "edit" || mode === "carry";
  $("#planHeading").textContent = mode === "edit" ? "Edit trip details" : "Plan your trip";
  $("#planOk").textContent = mode === "edit" ? "Update my trip page" : mode === "carry" || mode === "new" ? "Create new trip" : "Create my trip page";
  $("#planCancel").textContent = first ? "Skip for now" : "Cancel";
  drawRows(); showPlanner(true); setLook(pf.elements.theme.value); scrollTo(0, $("main").offsetTop - 10);
}
function showPlanner(on, tab = "list") {
  if (!on) {
    $("#backupDownloads").hidden = true;
    $("#backupJsonDownload").onclick = $("#backupPdfDownload").onclick = null;
  }
  $("#planner").hidden = !on; $(".tabs").hidden = on; $("#exportMenu").hidden = on; $("#startBtn").hidden = on;
  $("#headerProfile").hidden = on;
  const newTrip = on && (planMode === "new" || planMode === "carry");
  for (const id of ["heroRoute","heroGroup","heroDates","countdown"]) $("#" + id).hidden = newTrip;
  if (newTrip) {
    $("#heroTitle").textContent = "New trip";
    document.title = "New trip · TrailMate";
  } else if (!on) renderHero();
  if (on) $$("main > section[id^=tab-]").forEach(s => s.hidden = true);
  else { openTab(tab); setLook(state.theme); }
}
pf.addEventListener("input", e => { if (e.target.name === "start") pf.elements.end.min = e.target.value; });
pf.addEventListener("change", e => { if (e.target.name === "theme") setLook(e.target.value); });
pf.addEventListener("change", e => { if (e.target.name === "group" || e.target.name === "count") { readRows(); drawRows(); } });
$("#planCancel").onclick = () => { if (planMode === "first") { state.skipped = true; save(); } showPlanner(false, returnTab); };
pf.onsubmit = async e => {
  e.preventDefault(); readRows();
  const v = k => pf.elements[k].value.trim();
  if (v("start") && v("end") && v("end") < v("start")) return toast("End date is before start date.");
  if (!v("from") || !v("to")) return toast("Please fill From and To.");
  const members = draft.slice(0, groupSize()).map((m, i) => ({...m, name:m.name.trim() || `Member ${i + 1}`}));
  const group = pf.elements.group.value, theme = v("theme"), suggest = pf.elements.suggest.checked;
  const keep = planMode === "new" ? emptyTrip() : state.trip;
  const trip = {sosName:keep.sosName, sosPhone:keep.sosPhone, title:v("title") || `${v("to")} Trip`, from:v("from"), to:v("to"), start:v("start"), end:v("end"), notes:planMode === "new" || planMode === "carry" ? "" : state.trip.notes, group};
  trip.fromCoords = trip.from === keep.from ? keep.fromCoords : "";
  trip.toCoords = planMode === "edit" && trip.to === keep.to ? keep.toCoords : "";
  const shared = () => members.length > 1 ? [makeCat(SHARED_LISTS[group])] : [];
  let categories;
  // On a first visit the preloaded list is untouched, so build fresh from the answers.
  if (planMode === "new" || (planMode === "first" && !hadData)) {
    categories = suggest ? [...members.flatMap(m => personalLists(m, theme)), ...shared()] : [];
  } else {
    const kept = new Set(members.map(m => m.id));
    const gone = state.members.filter(m => !kept.has(m.id));
    if (planMode !== "carry" && gone.length && !await ask("Remove travellers?", [], "Remove", `The lists of ${gone.map(m => m.name).join(", ")} will be deleted.`)) return;
    categories = state.categories.filter(c => !c.owner || kept.has(c.owner));
    const hadGroup = state.members.length > 0;
    // Lists made before any traveller was added become the first traveller's lists.
    if (!hadGroup) categories = categories.map(c => ({...c, owner:members[0].id}));
    for (const m of members) {
      const isNew = !state.members.some(o => o.id === m.id);
      const has = categories.some(c => c.owner === m.id);
      if (!isNew) continue;
      if (!hadGroup && has) { if (suggest && AGE_EXTRAS[m.age]) categories.push(makeCat(AGE_EXTRAS[m.age], m.id)); }
      else if (planMode === "edit" || planMode === "carry" || suggest) categories.push(...personalLists(m, theme));
    }
    if (members.length > 1 && state.members.length < 2 && (planMode === "edit" || planMode === "carry" || suggest)) categories.push(...shared());
  }
  if (planMode === "carry") categories = categories.map(c => ({...c, open:true, items:c.items.map(i => ({...i, done:false}))}));
  const journey = planMode === "new" || planMode === "carry" ? [] : state.journey;
  const activities = planMode === "new" || planMode === "carry" ? [] : state.activities;
  const spending = planMode === "new" || planMode === "carry" ? emptySpending() : state.spending;
  const next = {trip, members, oldName:"", theme, categories, journey, activities, spending, manualOrder:true};
  const archive = (planMode === "new" || planMode === "carry") && hasTrip(state) ? [...savedTrips,state] : savedTrips;
  if (!save(next, archive)) return;
  state = next;
  person = "all"; filter = "all"; query = ""; $("#search").value = ""; syncChips();
  renderAll(); showPlanner(false, planMode === "edit" ? returnTab : "trip"); scrollTo(0, 0);
  toast(planMode === "edit" ? "Trip details updated" : "Your trip page is ready");
};
$("#editGroup").onclick = () => openPlanner("edit");
function startNewTrip() {
  const items = state.categories.reduce((n, c) => n + c.items.length, 0), people = state.members.length;
  // Nothing to carry over yet, so go straight to a blank form.
  if (!hasTrip(state)) return openPlanner("new");
  const d = $("#newDlg");
  $("#carryInfo").textContent = `Carrying over keeps your travellers (${people}), categories (${state.categories.length}) and items (${items}, all unticked), plus your starting city, theme and emergency contact. You enter the new destination and dates.`;
  $("#backupFirst").checked = true;
  $("#newBackupStatus").hidden = true;
  d.showModal();
}
$("#newBtn").onclick = $("#startBtn").onclick = startNewTrip;

function hasTrip(entry) {
  return entry.members.length || entry.categories.length || entry.journey.length || entry.activities.length ||
    entry.spending.limit || entry.spending.expenses.length || Object.values(entry.trip).some(Boolean);
}
function tripStatus(trip, today) {
  if ((trip.start || trip.end) > today) return "Upcoming";
  if ((trip.end || trip.start) && (trip.end || trip.start) < today) return "Completed";
  return trip.start || trip.end ? "Live" : "Unscheduled";
}
const profileForm = $("#profileForm"), profileKey = "trailmate.profile";
function localToday() {
  const now = new Date();
  return [now.getFullYear(),now.getMonth()+1,now.getDate()].map(n=>String(n).padStart(2,"0")).join("-");
}
function tripSummary(t) {
  return `<strong>${esc(t.title || t.to || "Untitled trip")}</strong><div class="muted">
    ${[t.from,t.to].filter(Boolean).map(esc).join(" → ")} ${[t.start,t.end].filter(Boolean).map(d=>esc(fmt(d))).join(" – ")}</div>`;
}
function renderLiveHome() {
  const today = localToday(), box = $("#liveHome");
  const live = [...savedTrips,state].flatMap((entry,i)=>tripStatus(entry.trip,today) === "Live" ?
    [`<div class="row between"><div>${tripSummary(entry.trip)}</div>${i === savedTrips.length ?
      '<span class="muted">Open now</span>' : `<button type="button" class="btn" data-open-trip="${i}">Open live trip</button>`}</div>`] : []);
  box.hidden = !live.length;
  box.innerHTML = live.length ? '<h2>Live trips</h2>' + live.join("") : "";
}
function renderProfile() {
  try {
    const profile = JSON.parse(localStorage.getItem(profileKey) || "{}");
    profile.displayName ??= localStorage.getItem("trailmate.profile.name") || "";
    for (const [key,value] of Object.entries(profile)) if (profileForm.elements.namedItem(key)) profileForm.elements.namedItem(key).value = value;
  } catch (_) {}
  renderTripHistory();
}
function renderTripHistory() {
  const today = localToday();
  const groups = {"Live":[],"Upcoming":[],"Completed":[],"Unscheduled":[]};
  [...savedTrips,state].forEach((entry,index) => {
    const active = index === savedTrips.length;
    if (active && !hasTrip(entry)) return;
    const t = entry.trip;
    groups[tripStatus(t,today)].push(`<li class="row between"><div>${tripSummary(t)}</div>
      <button type="button" class="btn" data-open-trip="${index}">${active ? "View open trip" : "Open trip"}</button></li>`);
  });
  $("#profileStats").innerHTML = ["Live","Upcoming","Completed"].map(label =>
    `<button type="button" class="btn stat" data-history="${label}"><small>${label === "Upcoming" ? "Next trips" : label}</small><strong>${groups[label].length}</strong></button>`).join("");
  const filter = $("#historyFilter").value;
  $("#myTrips").innerHTML = Object.entries(groups).filter(([label])=>!filter || label === filter).map(([label,items]) =>
    `<section><h3>${label}</h3>${items.length ? `<ul>${items.join("")}</ul>` : '<p class="muted">No trips</p>'}</section>`).join("");
}
$("#historyFilter").onchange = renderTripHistory;
$("#profileStats").onclick = event => {
  const filter = event.target.closest("[data-history]");
  if (filter) { $("#historyFilter").value = filter.dataset.history; renderTripHistory(); }
};
$("#profileNewTrip").onclick = startNewTrip;
profileForm.onsubmit = event => {
  event.preventDefault();
  try {
    const profile = Object.fromEntries([...new FormData(profileForm)].map(([key,value])=>[key,value.trim()]));
    localStorage.setItem(profileKey,JSON.stringify(profile)); toast("Profile saved");
  }
  catch (_) { toast("Could not save profile"); }
};
$("#myTrips").onclick = $("#liveHome").onclick = event => {
  const button = event.target.closest("[data-open-trip]");
  if (!button) return;
  const index = Number(button.dataset.openTrip);
  if (index === savedTrips.length) { openTab("trip"); scrollTo(0,0); return; }
  if (!savedTrips[index]) return;
  const next = clean(savedTrips[index]);
  const remaining = savedTrips.filter((_,i)=>i !== index);
  if (hasTrip(state)) remaining.push(state);
  if (!save(next, remaining)) return;
  state = next;
  person = "all"; filter = "all"; query = ""; $("#search").value = ""; syncChips();
  renderAll(); showPlanner(false,"trip"); scrollTo(0,0);
};

const newTripDialog = $("#newDlg");
const newTripForm = newTripDialog.querySelector("form");
let backingUpTrip = false;
newTripDialog.addEventListener("cancel", e => { if (backingUpTrip) e.preventDefault(); });
newTripForm.onsubmit = async e => {
  e.preventDefault();
  if (backingUpTrip) return;
  const choice = e.submitter?.value;
  if (choice !== "carry" && choice !== "fresh") { newTripDialog.close(); return; }
  if ($("#backupFirst").checked) {
    const status = $("#newBackupStatus");
    const controls = [...newTripForm.elements];
    backingUpTrip = true;
    controls.forEach(control => control.disabled = true);
    status.hidden = false;
    status.textContent = "Preparing JSON and PDF…";
    try {
      const base = fileBase();
      const json = JSON.stringify(state, null, 2);
      const pdf = await exportTripPDF({details:true,checklist:true,journey:true,activities:true,spending:true});
      const jsonFile = new Blob([json], {type:"application/json"});
      const pdfFile = new Blob([pdf], {type:"application/pdf"});
      const downloadJSON = () => download(jsonFile, base + "-backup.json");
      const downloadPDF = () => download(pdfFile, base + "-full-trip.pdf");
      downloadJSON();
      downloadPDF();
      $("#backupJsonDownload").onclick = downloadJSON;
      $("#backupPdfDownload").onclick = downloadPDF;
      $("#backupDownloads").hidden = false;
    } catch (_) {
      status.textContent = "Could not prepare the backup files. Retry or uncheck the backup option to continue.";
      return;
    } finally {
      backingUpTrip = false;
      controls.forEach(control => control.disabled = false);
    }
  }
  newTripDialog.close();
  openPlanner(choice === "carry" ? "carry" : "new");
};

const noteDialog = $("#noteDialog"), noteForm = $("#noteForm");
let editingNote, draftPhotos, locationRequest = 0;
const addressResults = $("#addressResults"), addressStatus = $("#addressStatus");
const addressCache = new Map();
let addressTimer, addressRequest;
function clearAddressSearch() {
  clearTimeout(addressTimer);
  addressRequest?.abort();
  addressResults.replaceChildren();
  addressResults.hidden = addressStatus.hidden = $("#addressCredits").hidden = true;
}
noteDialog.addEventListener("close", clearAddressSearch);
noteForm.elements.location.addEventListener("input", () => {
  clearAddressSearch();
  const query = noteForm.elements.location.value.trim();
  if (query.length < 3) return;
  addressTimer = setTimeout(() => searchAddresses(query), 500);
});
async function searchAddresses(query) {
  const controller = new AbortController();
  addressRequest = controller;
  const timeout = setTimeout(() => controller.abort("timeout"), 8000);
  addressStatus.hidden = false;
  addressStatus.textContent = "Searching for places…";
  try {
    const key = query.toLowerCase();
    let matches = addressCache.get(key);
    if (!matches) {
      const params = new URLSearchParams({q:query,limit:"6"});
      const response = await fetch("https://photon.komoot.io/api/?" + params,{signal:controller.signal});
      if (!response.ok) throw Error("Search unavailable");
      matches = (await response.json()).features;
      if (addressCache.size >= 40) addressCache.delete(addressCache.keys().next().value);
      addressCache.set(key,matches);
    }
    if (controller.signal.aborted) return;
    const seen = new Set();
    for (const {properties:p,geometry} of matches) {
      const [lon,lat] = geometry?.coordinates || [];
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat)>90 || Math.abs(lon)>180) continue;
      const street = [p.street,p.housenumber].filter(Boolean).join(" ");
      const address = [...new Set([p.name,street,p.district,p.city,p.county,p.state,p.postcode,p.country].filter(Boolean))].join(", ").slice(0,250);
      const signature = address + "|" + lat.toFixed(4) + "|" + lon.toFixed(4);
      if (!address || seen.has(signature)) continue;
      seen.add(signature);
      const item = document.createElement("li"), button = document.createElement("button");
      button.type = "button";
      button.textContent = address;
      button.onclick = () => {
        locationRequest++;
        noteForm.elements.location.value = address;
        noteForm.elements.latitude.value = lat.toFixed(6);
        noteForm.elements.longitude.value = lon.toFixed(6);
        if (!noteForm.elements.place.value.trim() && p.name) noteForm.elements.place.value = p.name.slice(0,120);
        clearAddressSearch();
        $("#addressCredits").hidden = false;
        $("#locationStatus").textContent = "Address and coordinates added.";
        noteForm.elements.location.focus();
      };
      item.append(button);
      addressResults.append(item);
    }
    addressResults.hidden = !seen.size;
    $("#addressCredits").hidden = !seen.size;
    addressStatus.hidden = !!seen.size;
    addressStatus.textContent = "No matching places. Try adding the city or state, or enter the address manually.";
  } catch (_) {
    if (controller.signal.aborted && controller.signal.reason !== "timeout") return;
    addressStatus.textContent = "Address search is unavailable. You can still enter an address manually.";
  } finally { clearTimeout(timeout); }
}
const photo = (src, alt, lazy = true) => `<img src="${esc(src)}" alt="${esc(alt)}"${lazy ? ' loading="lazy"' : ""}>`;
const journeyEntries = () => state.journey;
function journeyRoute(includeNotes = true, includeEndpoints = true) {
  const {from, to, fromCoords, toCoords} = state.trip;
  const endpoint = (kind, place, value = "") => {
    const [latitude, longitude] = value.split(",").map(part => part.trim());
    return {kind, place, date:kind === "start" ? state.trip.start : state.trip.end, photos:[], latitude, longitude};
  };
  return [
    ...(includeEndpoints && from ? [endpoint("start", from, fromCoords)] : []),
    ...(includeNotes ? journeyEntries() : []),
    ...(includeEndpoints && to ? [endpoint("end", to, toCoords)] : [])
  ];
}
function noteContent(n, lazy) {
  const coords = routeCoordinates(n) ? `Lat ${n.latitude}, Lon ${n.longitude}` : "";
  const details = [n.date && fmt(n.date), n.time, n.location, coords].filter(Boolean).map(esc).join(" · ");
  return `${details ? `<p class="muted">${details}</p>` : ""}
    ${n.description ? `<p class="note-description">${esc(n.description)}</p>` : ""}
    ${n.photos.length ? `<div class="note-photos">${n.photos.map((src, i) => photo(src, `${n.place}, photo ${i + 1}`, lazy)).join("")}</div>` : ""}`;
}
function routeMarkup(stops, interactive) {
  const panels = [];
  for (let i = 0; i < stops.length; i += 6) panels.push(routeDrawing(stops, interactive, i, 6, state.theme));
  return panels.length ? `<div class="roadmap">${panels.join("")}</div>` : "";
}
function routeLinks(stops) {
  const links = routeDirections(stops.filter(stop => stop.routeStop !== false));
  return links.map((href, i) => `<a class="btn" href="${esc(href)}" target="_blank" rel="noopener">${links.length === 1 ? "Driving route in Google Maps" : `Driving directions · Leg ${i + 1}`}</a>`).join("");
}
function routeList(stops, inApp = false) {
  return `<ol class="route-list">${stops.map((n, i) => `
    <li><details id="route-stop-${i + 1}" ${n.id && inApp ? `data-note="${n.id}"` : ""}>
      <summary><span class="stop-number">${i + 1}</span>${esc(n.place)}${n.kind ? ` · ${n.kind === "start" ? "Departure" : "Destination"}` : ""}</summary>
      ${noteContent(n, inApp)}
      <div class="route-location row">
        <a class="btn" href="${esc(mapSearch(n))}" target="_blank" rel="noopener">View place in Google Maps</a>
        ${inApp && n.id ? '<button class="btn" data-note-action="edit">Edit or move</button><button class="btn" data-note-action="insert">Add next stop</button><button class="btn" data-note-action="delete">Delete</button>' : ""}
      </div>
    </details></li>`).join("")}</ol>`;
}
function renderJourney() {
  const stops = journeyRoute();
  $("#exportMemories").hidden = !state.journey.length;
  $("#journeyRoadmap").innerHTML = geographicMap(stops) || (stops.length ?
    '<p class="map-hint">Add coordinates to your stops to see them on the map. You can also open the named stops in Google Maps.</p>' + routeMarkup(stops, true) : "");
  $("#journeyActions").innerHTML = routeLinks(stops) + (stops.length ? '<button class="btn" id="downloadRoadmap">Export roadmap (SVG)</button>' : "");
  if (geographicRoute(stops).features.length) $("#journeyActions").insertAdjacentHTML("beforeend", '<button class="btn" id="downloadMap">Export map coordinates (GeoJSON)</button>');
  $("#journeyNotes").innerHTML = stops.length ? routeList(stops, true) : '<p class="muted">Add a stop to start your journey.</p>';
}
const routeStyles = document.createElement("style");
routeStyles.textContent = ROUTE_STYLES;
document.head.append(routeStyles);
bindRoadmap($("#journeyRoadmap"));
$("#journeyActions").onclick = e => {
  if (e.target.id === "downloadRoadmap") {
    download(new Blob([routeDrawing(journeyRoute(), false, 0, undefined, state.theme)], {type:"image/svg+xml;charset=utf-8"}), fileBase() + "-roadmap.svg");
  }
  if (e.target.id === "downloadMap") {
    download(new Blob([JSON.stringify(geographicRoute(journeyRoute()), null, 2)], {type:"application/geo+json"}), fileBase() + "-route.geojson");
  }
};
function openNote(note, insertAt) {
  clearAddressSearch();
  locationRequest++;
  editingNote = note;
  draftPhotos = [...(note?.photos || [])];
  $("#noteHeading").textContent = note ? "Edit journey note" : "Add journey note";
  noteForm.reset();
  const others = state.journey.filter(n => n !== note);
  noteForm.elements.position.innerHTML = Array.from({length:others.length + 1}, (_,i) =>
    `<option value="${i}">${i + 1} · ${i ? "After " + esc(others[i - 1].place) : "First stop"}</option>`).join("");
  noteForm.elements.position.value = String(insertAt ?? (note ? state.journey.indexOf(note) : others.length));
  noteForm.elements.routeStop.checked = note?.routeStop !== false;
  for (const field of NOTE_FIELDS) noteForm.elements[field].value = note?.[field] || "";
  $("#noteStatus").hidden = true;
  $("#locationStatus").textContent = "";
  renderNotePhotos();
  noteDialog.showModal();
  if (!note) locateNote();
}
function locateNote() {
  const status = $("#locationStatus");
  const request = ++locationRequest;
  if (!navigator.geolocation) {
    status.textContent = "Location is unavailable. You can enter coordinates manually.";
    return;
  }
  status.textContent = "Getting location…";
  const fields = [noteForm.elements.latitude, noteForm.elements.longitude];
  const original = fields.map(field => field.value);
  navigator.geolocation.getCurrentPosition(({coords}) => {
    if (request !== locationRequest || !noteDialog.open) return;
    if (fields.some((field, i) => field.value !== original[i])) {
      status.textContent = "Using the coordinates you entered.";
      return;
    }
    fields[0].value = coords.latitude.toFixed(6);
    fields[1].value = coords.longitude.toFixed(6);
    status.textContent = "Current location added.";
  }, () => {
    if (request !== locationRequest || !noteDialog.open) return;
    status.textContent = "Could not get your location. Retry or enter coordinates manually.";
  }, {enableHighAccuracy:true, timeout:10000, maximumAge:0});
}
$("#noteLocate").onclick = locateNote;
function renderNotePhotos() {
  $("#notePhotos").innerHTML = draftPhotos.map((src, i) => `<div>${photo(src, `Photo ${i + 1}`)}
    <button type="button" class="btn" data-remove-photo="${i}" aria-label="Remove photo ${i + 1}">Remove</button></div>`).join("");
}
async function resizePhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 1000 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", .72);
  } finally {
    URL.revokeObjectURL(url);
  }
}
$("#addNote").onclick = () => openNote();
$("#noteCancel").onclick = () => noteDialog.close();
$("#notePhotos").onclick = e => {
  const button = e.target.closest("[data-remove-photo]");
  if (!button) return;
  draftPhotos.splice(Number(button.dataset.removePhoto), 1);
  renderNotePhotos();
};
let cameraRequest = 0;
function closeCamera() {
  cameraRequest++;
  const video = $("#cameraPreview");
  video.srcObject?.getTracks().forEach(track => track.stop());
  video.srcObject = null;
  $("#cameraPanel").hidden = true;
}
$("#cameraClose").onclick = closeCamera;
noteDialog.addEventListener("close", closeCamera);
$("#takePhoto").onclick = async () => {
  closeCamera();
  if (!navigator.mediaDevices?.getUserMedia) return noteForm.elements.camera.click();
  const request = cameraRequest, status = $("#noteStatus"), video = $("#cameraPreview");
  try {
    const stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
    if (request !== cameraRequest || !noteDialog.open) { stream.getTracks().forEach(t => t.stop()); return; }
    video.srcObject = stream;
    $("#cameraPanel").hidden = false;
    await video.play();
    status.hidden = true;
  } catch (_) {
    if (request !== cameraRequest) return;
    closeCamera();
    status.hidden = false;
    status.textContent = "Camera unavailable. Allow camera access and retry, or choose Browse photos.";
  }
};
$("#cameraShutter").onclick = () => {
  const video = $("#cameraPreview");
  if (!video.videoWidth) return;
  const scale = Math.min(1,1000 / Math.max(video.videoWidth,video.videoHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext("2d").drawImage(video,0,0,canvas.width,canvas.height);
  draftPhotos.push(canvas.toDataURL("image/jpeg",.78));
  closeCamera();
  renderNotePhotos();
};
$("#browsePhotos").onclick = () => noteForm.elements.photos.click();
noteForm.elements.camera.onchange = noteForm.elements.photos.onchange = async e => {
  const input = e.target, files = [...input.files], status = $("#noteStatus");
  if (!files.length) return;
  const controls = ["takePhoto","browsePhotos","noteSave","noteCancel"].map(id => $("#" + id));
  controls.forEach(control => control.disabled = true);
  status.hidden = false;
  status.textContent = "Preparing photos…";
  let failed = 0;
  for (const file of files) {
    try { draftPhotos.push(await resizePhoto(file)); }
    catch (_) { failed++; }
  }
  input.value = "";
  controls.forEach(control => control.disabled = false);
  status.hidden = !failed;
  status.textContent = failed ? `${failed} photo(s) could not be opened. Try a JPEG or PNG.` : "";
  renderNotePhotos();
};
noteDialog.addEventListener("cancel", e => { if ($("#noteSave").disabled) e.preventDefault(); });
noteForm.onsubmit = e => {
  e.preventDefault();
  const fields = Object.fromEntries(NOTE_FIELDS.map(k => [k, noteForm.elements[k].value.trim()]));
  const status = $("#noteStatus");
  status.hidden = false;
  if (!fields.place) { status.textContent = "Enter a place name."; return; }
  if (Boolean(fields.latitude) !== Boolean(fields.longitude)) {
    status.textContent = "Enter both latitude and longitude, or leave both blank.";
    return;
  }
  if (editingNote && !state.journey.includes(editingNote)) {
    status.textContent = "This note changed in another tab. Close and reopen it to edit.";
    return;
  }
  const note = {id:editingNote?.id || uid(), ...fields, photos:draftPhotos, routeStop:noteForm.elements.routeStop.checked};
  const journey = state.journey.filter(n => n !== editingNote);
  journey.splice(Number(noteForm.elements.position.value), 0, note);
  const next = {...state, journey, manualOrder:true};
  if (!save(next)) { status.textContent = "Could not save. Try removing some photos or check browser storage."; return; }
  state = next;
  noteDialog.close();
  renderJourney();
  renderActivities();
};
$("#journeyNotes").onclick = async e => {
  const button = e.target.closest("[data-note-action]");
  if (!button) return;
  const note = state.journey.find(n => n.id === button.closest("[data-note]").dataset.note);
  if (!note) return;
  if (button.dataset.noteAction === "edit") return openNote(note);
  if (button.dataset.noteAction === "insert") return openNote(undefined, state.journey.indexOf(note) + 1);
  if (!await ask("Delete journey note?", [], "Delete", note.place)) return;
  const next = {...state, journey:state.journey.filter(n => n !== note),
    activities:state.activities.map(a => a.placeId === note.id ? {...a, placeId:""} : a)};
  if (!save(next)) return;
  state = next;
  renderJourney();
  renderActivities();
};

const activityDialog = $("#activityDialog"), activityForm = $("#activityForm");
let editingActivity;
function activityContent(activity) {
  const place = activityPlace(activity);
  return `${place ? `<p class="activity-place">📍 ${esc(place)}</p>` : ""}${activity.description ? `<p class="activity-description">${esc(activity.description)}</p>` : ""}
    ${activity.links.length ? `<ul class="activity-links">${activity.links.map(href =>
      `<li><a href="${esc(href)}" target="_blank" rel="noopener">${esc(new URL(href).hostname)}</a></li>`).join("")}</ul>` : ""}`;
}
function activityPlace(activity) {
  return activity.placeId && journeyRoute().find(n => (n.kind || n.id) === activity.placeId)?.place || "";
}
function renderActivities() {
  const done = state.activities.filter(a => a.done).length;
  $("#activityCount").textContent = state.activities.length ? `${done} of ${state.activities.length} complete` : "";
  $("#activityList").innerHTML = state.activities.map(a => `
    <article class="card activity-card" data-activity="${a.id}">
      <label class="activity-title"><input type="checkbox" ${a.done ? "checked" : ""}><span>${esc(a.title)}</span></label>
      ${activityContent(a)}
      <div class="row"><button class="btn" data-activity-action="edit">Edit</button><button class="btn" data-activity-action="delete">Delete</button></div>
    </article>`).join("") || '<p class="card muted">Add a photo shoot, a place to shop, or anything else you want to do on this trip.</p>';
}
function openActivity(activity) {
  editingActivity = activity;
  activityForm.reset();
  activityForm.elements.placeId.innerHTML = '<option value="">Choose later</option>' + journeyRoute().map((n,i) =>
    `<option value="${n.kind || n.id}">${i + 1} · ${esc(n.place)}</option>`).join("");
  activityForm.elements.placeId.value = activity?.placeId || "";
  $("#activityHeading").textContent = activity ? "Edit activity" : "Add activity";
  $("#activityStatus").hidden = true;
  activityForm.elements.title.value = activity?.title || "";
  activityForm.elements.description.value = activity?.description || "";
  activityForm.elements.links.value = activity?.links.join("\n") || "";
  activityDialog.showModal();
}
function commitActivities(activities) {
  const next = {...state, activities};
  if (!save(next)) return false;
  state = next;
  renderActivities();
  return true;
}
$("#addActivity").onclick = () => openActivity();
$("#activityCancel").onclick = () => activityDialog.close();
activityForm.onsubmit = e => {
  e.preventDefault();
  const title = activityForm.elements.title.value.trim();
  const description = activityForm.elements.description.value.trim();
  const rawLinks = activityForm.elements.links.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const links = rawLinks.map(activityLink);
  const status = $("#activityStatus");
  status.hidden = false;
  if (!title) { status.textContent = "Enter an activity name."; return; }
  if (links.some(href => !href)) { status.textContent = "Use a complete http:// or https:// address for each link."; return; }
  if (editingActivity && !state.activities.includes(editingActivity)) { status.textContent = "This activity changed in another tab. Reopen it to edit."; return; }
  if (state.activities.some(a => a !== editingActivity && activityKey(a.title) === activityKey(title))) {
    status.textContent = "This trip already has an activity with that name.";
    return;
  }
  const activity = {id:editingActivity?.id || uid(), title, description, links:[...new Set(links)], done:editingActivity?.done || false, placeId:activityForm.elements.placeId.value};
  const next = editingActivity ? state.activities.map(a => a === editingActivity ? activity : a) : [...state.activities, activity];
  if (commitActivities(next)) activityDialog.close();
  else status.textContent = "Could not save the activity.";
};
$("#activityList").onchange = e => {
  if (e.target.type !== "checkbox") return;
  const id = e.target.closest("[data-activity]").dataset.activity;
  if (!commitActivities(state.activities.map(a => a.id === id ? {...a, done:e.target.checked} : a))) renderActivities();
  $("#activityList").querySelector(`[data-activity="${id}"] input`)?.focus();
};
$("#activityList").onclick = async e => {
  const button = e.target.closest("[data-activity-action]");
  if (!button) return;
  const activity = state.activities.find(a => a.id === button.closest("[data-activity]").dataset.activity);
  if (!activity) return;
  if (button.dataset.activityAction === "edit") { openActivity(activity); return; }
  if (await ask("Delete activity?", [], "Delete", activity.title)) commitActivities(state.activities.filter(a => a !== activity));
};

const catTitle = c => isGroup() ? `${c.name} (${ownerName(c.owner)})` : c.name;
function tripReportDetails() {
  const t = state.trip;
  return [
    ["Trip type", t.group],
    ["Travellers", state.members.map(m => `${m.name} (${m.age})`).join(", ") || state.oldName],
    ["Theme", SCENES[state.theme].name],
    ["Emergency contact", [t.sosName, t.sosPhone].filter(Boolean).join(" · ")],
    ["Planning notes", t.notes]
  ].filter(([, value]) => value);
}
function buildTripPage({details:includeDetails = false, checklist:includeChecklist = false, journey:includeJourney = false, activities:includeActivities = false, spending:includeSpending = false}) {
  const t = state.trip;
  const {ink, accent, soft, paper} = tripPalette(state.theme);
  const memoriesOnly = includeJourney && !includeDetails && !includeChecklist && !includeActivities && !includeSpending;
  const title = memoriesOnly ? "Happy Memories" : includeDetails ? t.title || "Trip report" : includeJourney ? "Trip journal" : includeChecklist ? "Packing checklist" : includeActivities ? "Things to do" : "Trip spending";
  const spending = includeSpending ? spendingReport(state.spending) : null;
  const subtitle = includeDetails ? esc(dates()) : "";
  const details = includeDetails ? tripReportDetails() : [];
  const checklist = includeChecklist && state.categories.map(c => `<section class="packing">
    <h3>${esc(catTitle(c))}</h3>
    ${c.items.length ? `<table><thead><tr><th scope="col">Item</th><th scope="col">Quantity</th><th scope="col">Status</th></tr></thead>
    <tbody>${c.items.map(i => `<tr><td>${esc(i.name)}</td><td>${esc(i.qty)}</td><td>${i.done ? "Completed" : "Pending"}</td></tr>`).join("")}</tbody></table>` : "<p>No items.</p>"}
  </section>`).join("");
  const stops = journeyRoute(includeJourney, includeDetails);
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><style>
  *{box-sizing:border-box}body{--line:${soft};--p1:${accent};max-width:70rem;margin:auto;padding:clamp(1rem,5vw,3rem);background:${paper};color:${ink};font:1rem/1.55 system-ui,sans-serif;overflow-wrap:anywhere}
  header{overflow:hidden;border-radius:24px;background:linear-gradient(100deg,${ink},${accent});color:white;margin-bottom:2rem;display:grid;gap:.65rem;padding-top:clamp(1.3rem,4vw,3rem);print-color-adjust:exact}
  header h1,header p,header button{margin-inline:clamp(1rem,4vw,2.8rem)!important}header svg{width:100%;height:auto;display:block}
  h1,h2,h3{line-height:1.12}h1{font-size:clamp(2.3rem,7vw,5.4rem);letter-spacing:-.055em;margin:0}h2{margin:2rem 0 1rem;font-size:clamp(1.5rem,3vw,2.35rem);letter-spacing:-.035em}
  header p{margin:0;color:white;font-weight:650}
  article,.packing{background:#fff;padding:1.1rem;margin:.65rem 0;border:1px solid ${soft};border-radius:12px}article h3,.packing h3{margin:0 0 .45rem}.muted{color:${ink}}
  .export-journey{display:grid;grid-template-columns:minmax(0,1.65fr) minmax(0,1fr);gap:1.25rem;align-items:start}
  .export-journey .roadmap{margin-top:0}
  .activity-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:.8rem}
  .activity-description{white-space:pre-wrap}.activity-links{padding-left:1.15rem}
  .activity-state{font-size:.85rem;font-weight:650;color:${accent};margin:0}
  a{color:${accent}}
  .note-description,dd{white-space:pre-wrap}.note-photos{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:.75rem}
  img{display:block;width:100%;height:auto;border-radius:6px}dt{font-weight:bold}dd{margin:0 0 .65rem}
  table{width:100%;border-collapse:collapse;text-align:left}th,td{padding:.45rem;border-bottom:1px solid #d2dbd4}
  button{justify-self:start;font:inherit;padding:.55rem .9rem;cursor:pointer;border:0;border-radius:8px;background:${accent};color:white}
  @media(max-width:720px){.export-journey{display:block}}
  @media print{body{max-width:none;padding:0;background:white}header{padding:0 0 1rem}button{display:none}h2,h3{break-after:avoid}img,tr,.activity-card{break-inside:avoid}img{max-height:90mm;object-fit:contain}.export-journey{display:block}.roadmap svg{print-color-adjust:exact}}
  ${ROUTE_STYLES}
</style></head><body>
<header><h1>${esc(title)}</h1>${subtitle ? `<p>${subtitle}</p>` : ""}<button type="button" onclick="window.print()">Print / Save as PDF</button>${tripCover(state.theme)}</header>
${includeJourney || stops.length ? `<section><h2>${includeJourney ? "Journey roadmap" : "Route"}</h2><div class="export-journey">${routeMarkup(stops, true)}
  <div><div class="route-actions">${routeLinks(stops)}</div>${routeList(stops)}${includeJourney && !state.journey.length ? "<p>No journey notes yet.</p>" : ""}</div></div></section>` : ""}
${includeDetails ? `<section><h2>Trip details</h2><dl>${details.map(([key,value]) => `<dt>${key}</dt><dd>${esc(value)}</dd>`).join("")}</dl></section>` : ""}
${includeChecklist ? `<section><h2>Packing checklist</h2>${checklist || "<p>No categories yet.</p>"}</section>` : ""}
${includeActivities ? `<section><h2>Things to do</h2><div class="activity-grid">${state.activities.map(a =>
  `<article class="activity-card"><h3>${esc(a.title)}</h3><p class="activity-state">${a.done ? "Completed" : "To do"}</p>${activityContent(a)}</article>`).join("") || "<p>No activities yet.</p>"}</div></section>` : ""}
${spending ? `<section><h2>Trip spending</h2><p>${esc(spending.summary)}</p>${spending.rows.length ? `<table><thead><tr><th>Expense</th><th>Amount</th></tr></thead><tbody>${spending.rows.map(([name,amount]) => `<tr><td>${esc(name)}</td><td>${esc(amount)}</td></tr>`).join("")}</tbody></table>` : ""}</section>` : ""}
<footer><p>Designed and developed by Pruthvi Raj.</p></footer>
<script>
(${bindRoadmap.toString()})(document);
let collapsed = [];
window.addEventListener("beforeprint", function () {
  collapsed = Array.from(document.querySelectorAll(".route-list details:not([open])"));
  collapsed.forEach(function (entry) { entry.open = true; });
});
window.addEventListener("afterprint", function () {
  collapsed.forEach(function (entry) { entry.open = false; });
  collapsed = [];
});
</script></body></html>`;
}

const exportDialog = $("#exportDialog"), exportForm = $("#exportForm");
const exportSections = ["details","checklist","journey","activities","spending"];
function exportTripPDF(selection) {
  const stops = journeyRoute(selection.journey, selection.details);
  const roadmaps = [];
  for (let i = 0; i < stops.length; i += 6) roadmaps.push(routeDrawing(stops, false, i, 6, state.theme));
  return tripBackupPDF({
    title:selection.details ? state.trip.title || "Trip report" : exportSections.filter(k => selection[k]).map(k =>
      ({checklist:"Packing checklist",journey:"Journey memories",activities:"Things to do",spending:"Trip spending"})[k]).join(" · "),
    details:selection.details ? [["Dates",dates()], ...tripReportDetails()] : [],
    categories:selection.checklist ? state.categories.map(c => ({label:catTitle(c), items:c.items})) : null,
    activities:selection.activities ? state.activities.map(a => ({...a, place:activityPlace(a)})) : null,
    spending:selection.spending ? spendingReport(state.spending) : null,
    stops, roadmaps, cover:tripCover(state.theme), coverPhoto:"themes/" + state.theme + ".webp", palette:tripPalette(state.theme)
  });
}
function openExport(sections = ["details","checklist","journey","activities"]) {
  exportForm.reset();
  for (const key of exportSections) exportForm.elements[key].checked = sections.includes(key);
  $("#exportStatus").hidden = true;
  exportDialog.showModal();
}
$("#exportMenu").onclick = $("#exportTrip").onclick = () => openExport();
$("#exportMemories").onclick = () => openExport(["journey"]);
$("#exportCancel").onclick = () => exportDialog.close();
exportForm.onsubmit = async e => {
  e.preventDefault();
  const selection = Object.fromEntries(exportSections.map(key => [key, exportForm.elements[key].checked]));
  const status = $("#exportStatus");
  if (!Object.values(selection).some(Boolean)) {
    status.textContent = "Select at least one section.";
    status.hidden = false;
    return;
  }
  if (exportForm.elements.format.value === "html") {
    const html = buildTripPage(selection);
    const suffix = Object.values(selection).every(Boolean) ? "full-trip" :
      exportSections.filter(key => selection[key]).join("-");
    download(new Blob([html], {type:"text/html;charset=utf-8"}), fileBase() + "-" + suffix + ".html");
    exportDialog.close();
    return;
  }
  const submit = exportForm.querySelector('button:not([type="button"])');
  submit.disabled = true;
  status.hidden = false;
  status.textContent = "Preparing PDF…";
  try {
    const name = fileBase();
    const pdf = await exportTripPDF(selection);
    download(new Blob([pdf], {type:"application/pdf"}), name + "-trip.pdf");
    exportDialog.close();
  } catch (_) { status.textContent = "Could not generate the PDF. Please retry."; }
  finally { submit.disabled = false; }
};

let installEvt;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; $("#installBtn").hidden = false; });
$("#installBtn").onclick = async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $("#installBtn").hidden = true; };
addEventListener("storage", e => { if (e.key === KEY) { state = load(); renderAll(); showPlanner(false,"trip"); } });
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
initSpending();
renderAll();
let firstVisit = true;
try {
  firstVisit = !localStorage.getItem("trailmate.visited");
  localStorage.setItem("trailmate.visited","1");
} catch (_) {}
openTab(firstVisit ? "profile" : "trip");

const hero = $(".hero");
const pointerMotion = matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)");
hero.addEventListener("pointermove", event => {
  if (!pointerMotion.matches || event.pointerType === "touch") return;
  const box = hero.getBoundingClientRect();
  hero.style.setProperty("--motion-x", ((event.clientX-box.left)/box.width-.5)*14 + "px");
  hero.style.setProperty("--motion-y", ((event.clientY-box.top)/box.height-.5)*10 + "px");
});
hero.addEventListener("pointerleave", () => {
  hero.style.removeProperty("--motion-x");
  hero.style.removeProperty("--motion-y");
});
document.addEventListener("pointermove", event => {
  if (!pointerMotion.matches || event.pointerType === "touch") return;
  document.body.style.setProperty("--page-motion-x", event.clientX + "px");
  document.body.style.setProperty("--page-motion-y", event.clientY + "px");
});
