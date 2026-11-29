import { decryptPayload } from "./crypto.js";
import { toChartData } from "./adapter.js";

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

function showSheet(p) {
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

function drawTree(tree) {
  const byId = new Map(tree.people.map((p) => [p.id, p]));
  const chart = f3.createChart("#FamilyChart", toChartData(tree))
    .setTransitionTime(400)
    .setCardXSpacing(200)
    .setCardYSpacing(130)
    .setSingleParentEmptyCard(false)
    .setShowSiblingsOfMain(false);
  const card = chart.setCardHtml()
    .setCardDisplay([
      (d) => esc(d.data.nombre),
      (d) => esc(formatDate(d.data.nacimiento)),
    ])
    .setCardDim({ w: 170, h: 70, text_x: 75, text_y: 15, img_w: 60, img_h: 60, img_x: 5, img_y: 5 })
    .setOnCardClick((e, d) => {
      chart.updateMainId(d.data.id);
      chart.updateTree({ tree_position: "main_to_middle" });
      const p = byId.get(d.data.id);
      if (p) showSheet(p);
    });
  if (byId.has(tree.root)) chart.updateMainId(tree.root);
  chart.updateTree({ initial: true });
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
  let tree;
  try {
    tree = JSON.parse(text);
    $("gate").hidden = true;
    $("viewer").hidden = false;
    drawTree(tree);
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
