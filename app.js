import { decryptPayload } from "./crypto.js";
import { toChartData } from "./adapter.js";
import { renderTimeline, renderCalendar, todayISO } from "./views.js";

const $ = (id) => document.getElementById(id);
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// "1950" | "1950-03" | "1950-03-02" -> "1950" | "mar 1950" | "2 mar 1950"
export function formatDate(s) {
  const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(s || "");
  if (!m) return s || "";
  const [, y, mo, d] = m;
  if (!mo) return y;
  const mes = MESES[Number(mo) - 1] || mo;
  return d ? `${Number(d)} ${mes} ${y}` : `${mes} ${y}`;
}

let chart = null;
let byId = new Map();
let currentId = null;
let timeline = null;

function showSheet(p) {
  currentId = p.id;
  const photo = $("sheet-photo");
  if (p.foto && p.foto.startsWith("data:image/")) {
    photo.src = p.foto;
    photo.hidden = false;
  } else {
    photo.removeAttribute("src");
    photo.hidden = true;
  }
  $("sheet-name").textContent = p.nombre;
  const rows = [];
  if (p.nacimiento) rows.push(["Nacimiento", formatDate(p.nacimiento)]);
  if (p.lugar_nacimiento) rows.push(["Lugar de nacimiento", p.lugar_nacimiento]);
  if (p.fallecimiento) rows.push(["Fallecimiento", formatDate(p.fallecimiento)]);
  else if (!p.vivo) rows.push(["Fallecimiento", "fallecido/a"]);
  const dl = $("sheet-data");
  dl.replaceChildren();
  for (const [k, v] of rows) {
    const dt = document.createElement("dt");
    dt.textContent = k;
    const dd = document.createElement("dd");
    dd.textContent = v;
    dl.append(dt, dd);
  }
  $("sheet").hidden = false;
}

function pick(id) {
  const p = byId.get(id);
  if (p) showSheet(p);
}

function showView(name) {
  for (const b of document.querySelectorAll("#tabs [data-view]")) {
    b.setAttribute("aria-selected", String(b.dataset.view === name));
  }
  for (const v of ["tree", "timeline", "calendar"]) $("view-" + v).hidden = v !== name;
  if (name === "tree" && chart) chart.updateTree({ tree_position: "inherit", transition_time: 0 });
  if (name === "timeline" && timeline) timeline.fit();
}

function drawTree(tree) {
  byId = new Map(tree.people.map((p) => [p.id, p]));
  chart = f3.createChart("#FamilyChart", toChartData(tree))
    .setTransitionTime(400)
    .setCardXSpacing(200)
    .setCardYSpacing(130)
    .setSingleParentEmptyCard(false)
    .setShowSiblingsOfMain(false);
  chart.setCardHtml()
    .setCardDisplay([
      (d) => esc(d.data.nombre),
      (d) => esc(formatDate(d.data.nacimiento)),
    ])
    .setCardDim({ w: 170, h: 70, text_x: 75, text_y: 15, img_w: 60, img_h: 60, img_x: 5, img_y: 5 })
    .setOnCardClick((e, d) => {
      chart.updateMainId(d.data.id);
      chart.updateTree({ tree_position: "main_to_middle" });
      pick(d.data.id);
    });
  // Vista inicial: parte del ancestro con más descendientes para que se vea toda la familia, ajustado a pantalla.
  const count = (id, seen = new Set()) => {
    if (seen.has(id)) return 0;
    seen.add(id);
    for (const h of byId.get(id)?.hijos || []) count(h, seen);
    return seen.size;
  };
  let top = null;
  let best = -1;
  for (const p of tree.people) {
    if (byId.has(p.padre) || byId.has(p.madre)) continue;
    const n = count(p.id);
    if (n > best) { best = n; top = p.id; }
  }
  if (top) chart.updateMainId(top);
  chart.updateTree({ initial: true, tree_position: "fit" });
}

function drawOtherViews(tree) {
  const today = todayISO();
  timeline = renderTimeline($("view-timeline"), tree, today, pick);
  renderCalendar($("view-calendar"), tree, today, pick);
}

async function enter(password) {
  const msg = $("gate-msg");
  msg.textContent = "";
  let blob;
  try {
    const res = await fetch("payload.json", { cache: "no-store" });
    if (!res.ok) throw new Error("http " + res.status);
    blob = await res.json();
  } catch {
    msg.textContent = "No se pudo cargar el árbol";
    return;
  }
  let text;
  try {
    text = await decryptPayload(blob, password);
  } catch (e) {
    msg.textContent = e.message;
    return;
  }
  try {
    const tree = JSON.parse(text);
    $("gate").hidden = true;
    $("viewer").hidden = false;
    drawTree(tree);
    drawOtherViews(tree);
  } catch {
    $("gate").hidden = false;
    $("viewer").hidden = true;
    msg.textContent = "No se pudo cargar el árbol";
  }
}

$("gate-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = $("enter");
  btn.disabled = true;
  try {
    await enter($("password").value);
  } finally {
    btn.disabled = false;
  }
});
$("sheet-close").addEventListener("click", () => { $("sheet").hidden = true; });
$("sheet-tree").addEventListener("click", () => {
  if (!currentId || !chart) return;
  showView("tree");
  chart.updateMainId(currentId);
  chart.updateTree({ tree_position: "main_to_middle" });
  $("sheet").hidden = true;
});
for (const b of document.querySelectorAll("#tabs [data-view]")) {
  b.addEventListener("click", () => showView(b.dataset.view));
}
