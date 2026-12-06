const KEY = "trailmate.v1";
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

const GROUPS = {Individual:"🧍", Couple:"💑", Family:"👨‍👩‍👧", Friends:"🤝", Others:"👥"};
const AGES = ["Adult","Child","Senior"];
const THEMES = Object.keys(SCENES);
const FIELDS = ["title","from","to","start","end","notes","group","sosName","sosPhone"];
const emptyTrip = () => Object.fromEntries(FIELDS.map(k => [k, ""]));
const makeCat = ([name, items], owner = "") => ({id:uid(), name, owner, open:true, items:items.map(([n,q]) => ({id:uid(), name:n, qty:q, done:false}))});
const blank = () => ({trip:emptyTrip(), theme:"city", members:[], categories:[]});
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
  return {trip, members, skipped:!!d.skipped, oldName:members.length ? "" : oldName || s(d.oldName), theme:THEMES.includes(d.theme) ? d.theme : "city",
    categories:d.categories.map(c => ({id:uid(), name:s(c.name) || "Untitled", owner:ids.get(c.owner) || "", open:c.open !== false,
      items:(Array.isArray(c.items) ? c.items : []).map(i => ({id:uid(), name:s(i.name) || "Item", qty:s(i.qty) || "1", done:!!i.done}))}))};
}
const hadData = (() => { try { return !!localStorage.getItem(KEY); } catch (_) { return false; } })();
function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) return clean(JSON.parse(raw)); }
  catch (e) { try { localStorage.setItem(KEY + ".broken", localStorage.getItem(KEY)); } catch (_) {} }
  return blank();
}
let state = load(), filter = "all", query = "", person = "all";
const isGroup = () => state.members.length > 1;
const ownerName = id => (state.members.find(m => m.id === id) || {}).name || "Shared";
// "all" shows everything, "shared" only shared lists, a member shows own plus shared lists.
const visibleCats = () => state.categories.filter(c => !isGroup() || person === "all" || (person === "shared" ? !c.owner : !c.owner || c.owner === person));
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (e) { toast("Could not save. Browser storage is blocked or full."); }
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
}
function paintBar() { $('meta[name="theme-color"]').content = getComputedStyle(document.body).getPropertyValue("--h1").trim(); }
// Light or dark is a per-device preference, separate from the trip.
const MODE_KEY = "trailmate.mode", darkQuery = matchMedia("(prefers-color-scheme: dark)");
let mode = "auto";
try { const m = localStorage.getItem(MODE_KEY); if (m === "light" || m === "dark") mode = m; } catch (_) {}
function applyMode() {
  const dark = mode === "dark" || (mode === "auto" && darkQuery.matches);
  document.body.dataset.mode = dark ? "dark" : "light";
  $("#modeBtn").textContent = dark ? "☀️" : "🌙";
  $("#modeBtn").setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  $$("[data-mode-set]").forEach(b => b.classList.toggle("on", b.dataset.modeSet === mode));
  paintBar();
}
function setMode(m) { mode = m; try { localStorage.setItem(MODE_KEY, m); } catch (_) {} applyMode(); }
$("#modeBtn").onclick = () => setMode(document.body.dataset.mode === "dark" ? "light" : "dark");
$$("[data-mode-set]").forEach(b => b.onclick = () => setMode(b.dataset.modeSet));
darkQuery.addEventListener("change", applyMode);
function renderTips() {
  const winter = state.theme === "snow", t = state.trip;
  const own = t.sosPhone.trim() ? `<a href="tel:${esc(t.sosPhone.replace(/[^+\d]/g, ""))}"><b>${esc(t.sosPhone)}</b>${esc(t.sosName || "My emergency contact")}</a>` : "";
  $("#tab-tips").innerHTML = `<div class="card"><h3>🚨 Emergency numbers</h3><div class="sos">${own}${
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
function renderAll() { fillForm(); renderHero(); applyTheme(); applyMode(); renderMembers(); renderList(); }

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
function openTab(name) { $$("[data-tab]").forEach(x => { const on = x.dataset.tab === name; x.setAttribute("aria-selected", on); $("#tab-" + x.dataset.tab).hidden = !on; }); }
$$("[data-tab]").forEach(b => b.onclick = () => openTab(b.dataset.tab));
$("#tripForm").onsubmit = e => e.preventDefault();
$("#tripForm").oninput = e => {
  state.trip[e.target.name] = e.target.value;
  const f = $("#tripForm").elements;
  $("#saved").textContent = f.start.value && f.end.value && f.end.value < f.start.value ? "⚠ End date is before start date." : "Saved ✓";
  save(); renderHero(); if (e.target.name.startsWith("sos")) renderTips();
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
    state = next; save(); renderAll(); toast("Backup imported");
  } catch (_) { toast("That file is not a valid backup."); }
};
$("#uncheckBtn").onclick = async () => { if (!await ask("Untick all items?", [], "Untick")) return; state.categories.forEach(c => c.items.forEach(i => i.done = false)); save(); renderList(); toast("All items unticked"); };

// ---------- Planning form ----------
const pf = $("#planForm");
let planMode = "new", draft = [];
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
  const src = mode === "new" ? emptyTrip() : state.trip;
  const first = mode === "first";
  pf.reset();
  for (const k of ["from","to","start","end","title"]) pf.elements[k].value = src[k];
  pf.elements.theme.value = mode === "new" || (first && !hadData) ? "city" : state.theme;
  pf.elements.end.min = src.start;
  pf.elements.group.value = (mode !== "new" && state.trip.group) || "Individual";
  draft = mode !== "new" && state.members.length ? state.members.map(m => ({...m})) : [{id:uid(), name:mode === "new" ? "" : state.oldName || "", age:"Adult"}];
  pf.elements.count.value = Math.max(2, draft.length > 1 ? draft.length : 4);
  $("#suggestWrap").hidden = mode === "edit";
  $("#planOk").textContent = mode === "edit" ? "Update my trip page" : "Create my trip page";
  $("#planCancel").textContent = first ? "Skip for now" : "Cancel";
  drawRows(); showPlanner(true); setLook(pf.elements.theme.value); scrollTo(0, $("main").offsetTop - 10);
}
function showPlanner(on) {
  $("#planner").hidden = !on; $(".tabs").hidden = on; $("#pdfBtn").hidden = on;
  if (on) $$("main > section[id^=tab-]").forEach(s => s.hidden = true);
  else { openTab("list"); setLook(state.theme); }
}
pf.addEventListener("input", e => { if (e.target.name === "start") pf.elements.end.min = e.target.value; });
pf.addEventListener("change", e => { if (e.target.name === "theme") setLook(e.target.value); });
pf.addEventListener("change", e => { if (e.target.name === "group" || e.target.name === "count") { readRows(); drawRows(); } });
$("#planCancel").onclick = () => { if (planMode === "first") { state.skipped = true; save(); } showPlanner(false); };
pf.onsubmit = async e => {
  e.preventDefault(); readRows();
  const v = k => pf.elements[k].value.trim();
  if (v("start") && v("end") && v("end") < v("start")) return toast("End date is before start date.");
  if (!v("from") || !v("to")) return toast("Please fill From and To.");
  const members = draft.slice(0, groupSize()).map((m, i) => ({...m, name:m.name.trim() || `Member ${i + 1}`}));
  const group = pf.elements.group.value, theme = v("theme"), suggest = pf.elements.suggest.checked;
  const keep = planMode === "new" ? emptyTrip() : state.trip;
  const trip = {sosName:keep.sosName, sosPhone:keep.sosPhone, title:v("title") || `${v("to")} Trip`, from:v("from"), to:v("to"), start:v("start"), end:v("end"), notes:planMode === "new" ? "" : state.trip.notes, group};
  const shared = () => members.length > 1 ? [makeCat(SHARED_LISTS[group])] : [];
  let categories;
  // On a first visit the preloaded list is untouched, so build fresh from the answers.
  if (planMode === "new" || (planMode === "first" && !hadData)) {
    categories = suggest ? [...members.flatMap(m => personalLists(m, theme)), ...shared()] : [];
  } else {
    const kept = new Set(members.map(m => m.id));
    const gone = state.members.filter(m => !kept.has(m.id));
    if (gone.length && !await ask("Remove travellers?", [], "Remove", `The lists of ${gone.map(m => m.name).join(", ")} will be deleted.`)) return;
    categories = state.categories.filter(c => !c.owner || kept.has(c.owner));
    const hadGroup = state.members.length > 0;
    // Lists made before any traveller was added become the first traveller's lists.
    if (!hadGroup) categories.forEach(c => c.owner = members[0].id);
    for (const m of members) {
      const isNew = !state.members.some(o => o.id === m.id);
      const has = categories.some(c => c.owner === m.id);
      if (!isNew) continue;
      if (!hadGroup && has) { if (suggest && AGE_EXTRAS[m.age]) categories.push(makeCat(AGE_EXTRAS[m.age], m.id)); }
      else if (planMode === "edit" || suggest) categories.push(...personalLists(m, theme));
    }
    if (members.length > 1 && state.members.length < 2 && (planMode === "edit" || suggest)) categories.push(...shared());
  }
  state = {trip, members, oldName:"", theme, categories};
  person = "all"; filter = "all"; query = ""; $("#search").value = ""; syncChips();
  save(); renderAll(); showPlanner(false); scrollTo(0, 0); toast("Your trip page is ready");
};
$("#editGroup").onclick = () => openPlanner("edit");
$("#newBtn").onclick = async () => { if (!await ask("Plan a new trip?", [], "Continue", "Creating the new trip replaces the current one. Export a backup first if needed.")) return; openPlanner("new"); };

// PDF: the built-in jsPDF fonts cover Latin text only, so emoji are removed.
const pdfText = s => String(s).replace(/[\p{Extended_Pictographic}️‍]/gu, "").replace(/→/g, "to").replace(/₹/g, "Rs.").trim();
const unsupported = s => /[^\u0000-ÿ–—‘’“”•…€]/.test(pdfText(s));
const order = c => { const n = state.members.findIndex(m => m.id === c.owner); return n < 0 ? 99 : n; };
const catTitle = c => isGroup() ? `${c.name} (${ownerName(c.owner)})` : c.name;
function makePDF() {
  const t = state.trip;
  const cats = [...visibleCats()].sort((a, b) => order(a) - order(b));
  const who = state.members.map(m => m.name).join(", ");
  const texts = [...Object.values(t), who, ...cats.flatMap(c => [c.name, ...c.items.flatMap(i => [i.name, i.qty])])];
  if (texts.some(unsupported) || !window.jspdf) {
    // Other scripts (Hindi, Kannada, etc.): use the browser's own fonts through Print > Save as PDF.
    printView(cats); return;
  }
  const doc = new window.jspdf.jsPDF({unit:"mm", format:"a4"});
  const color = {snow:[30,78,121], beach:[0,112,122], forest:[36,92,58], desert:[154,74,28], hills:[63,94,56], city:[74,63,140]}[state.theme];
  doc.setFillColor(...color); doc.rect(0, 0, 210, 30, "F");
  doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(18);
  doc.text(doc.splitTextToSize(pdfText(t.title) || "My Trip", 182)[0], 14, 19);
  const info = [["Trip type", t.group], ["Travellers", who], ["From", t.from], ["To", t.to], ["Dates", dates().replace("–", "-")], ["Emergency", [t.sosName, t.sosPhone].filter(Boolean).join(" ")], ["Notes", t.notes]].filter(r => r[1]).map(r => [r[0], pdfText(r[1])]);
  let y = 36;
  if (info.length) { doc.autoTable({startY:y, body:info, theme:"plain", styles:{fontSize:10, cellPadding:1.5}, columnStyles:{0:{fontStyle:"bold", cellWidth:30}}}); y = doc.lastAutoTable.finalY + 6; }
  cats.forEach(c => {
    if (y > 255) { doc.addPage(); y = 16; }
    doc.setTextColor(...color); doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.text(pdfText(catTitle(c)) || "Category", 14, y);
    doc.autoTable({startY:y + 2, head:[["Done", "Item", "Qty", "Status"]],
      body:c.items.length ? c.items.map(i => ["", pdfText(i.name), pdfText(i.qty), i.done ? "Completed" : "Pending"]) : [["", "No items", "", ""]],
      headStyles:{fillColor:color}, styles:{fontSize:10}, columnStyles:{0:{cellWidth:15}, 2:{cellWidth:28}, 3:{cellWidth:28}},
      didDrawCell:d => {
        if (d.section !== "body" || d.column.index !== 0 || !c.items.length) return;
        const x = d.cell.x + 5, yy = d.cell.y + d.cell.height / 2 - 2;
        doc.setDrawColor(60); doc.setLineWidth(.3); doc.rect(x, yy, 4, 4);
        if (c.items[d.row.index].done) { doc.setLineWidth(.6); doc.line(x + .7, yy + 2, x + 1.7, yy + 3.1); doc.line(x + 1.7, yy + 3.1, x + 3.4, yy + .8); }
      }});
    y = doc.lastAutoTable.finalY + 10;
  });
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) { doc.setPage(p); doc.setFontSize(8); doc.setTextColor(120); doc.text(`Emergency: 112   |   Page ${p} of ${pages}`, 105, 290, {align:"center"}); }
  doc.save(fileBase() + (state.members.some(m => m.id === person) ? "-" + pdfText(ownerName(person)).replace(/\s+/g, "-") : "") + "-checklist.pdf");
  toast("PDF downloaded");
}
function printView(cats) {
  const w = window.open("", "_blank");
  if (!w) { toast("Allow pop-ups to create this PDF."); return; }
  const t = state.trip;
  w.document.write(`<!doctype html><meta charset="utf-8"><title>${esc(fileBase())}</title><style>body{font-family:sans-serif;padding:20px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #bbb;padding:6px;text-align:left}</style>
  <h1>${esc(t.title)}</h1><p>${[t.group, state.members.map(m => m.name).join(", "), [t.from,t.to].filter(Boolean).join(" → "), dates(), [t.sosName, t.sosPhone].filter(Boolean).join(" "), t.notes].filter(Boolean).map(esc).join("<br>")}</p>
  ${cats.map(c => `<h3>${esc(catTitle(c))}</h3><table><tr><th>Done</th><th>Item</th><th>Qty</th><th>Status</th></tr>${c.items.map(i => `<tr><td>${i.done ? "☑" : "☐"}</td><td>${esc(i.name)}</td><td>${esc(i.qty)}</td><td>${i.done ? "Completed" : "Pending"}</td></tr>`).join("")}</table>`).join("")}`);
  w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
  toast('Choose "Save as PDF" in the print window');
}
$("#pdfBtn").onclick = makePDF;

let installEvt;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; $("#installBtn").hidden = false; });
$("#installBtn").onclick = async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $("#installBtn").hidden = true; };
addEventListener("storage", e => { if (e.key === KEY) { state = load(); renderAll(); showPlanner(false); } });
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
renderAll();
// Ask for the plan on first visit, and once for data saved by the earlier version.
if (!state.members.length && !state.skipped) openPlanner("first");
