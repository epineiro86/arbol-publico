// Vistas de cronología y calendario (DOM). La lógica está en timeline.js y birthdays.js.
import { buildTimeline } from "./timeline.js";
import { birthdaysFor, monthGrid, describe, upcoming, undatedCount, MESES, DIAS } from "./birthdays.js";

const NAME_W = 124; // ancho de la columna de nombres (px); debe coincidir con --name-w en style.css
const LEFT_PAD = 16; // margen para que la primera etiqueta del eje no quede bajo los nombres
const PAD_RIGHT = 96; // sitio a la derecha para la etiqueta de la última barra

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

export function todayISO(now = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

// ---------------------------------------------------------------- cronología

export function renderTimeline(root, tree, today, onPick) {
  let scale = 8; // px por año
  let sort = "nacimiento";
  root.replaceChildren();

  const controls = el("div", "tl-controls");
  const sortSel = el("select");
  sortSel.setAttribute("aria-label", "Ordenar");
  for (const [v, t] of [["nacimiento", "Orden: nacimiento"], ["nombre", "Orden: nombre"]]) {
    const o = el("option", null, t);
    o.value = v;
    sortSel.append(o);
  }
  const zoomLabel = el("label", "tl-zoom", "Zoom ");
  const zoom = el("input");
  zoom.type = "range";
  zoom.min = "2";
  zoom.max = "30";
  zoom.value = String(scale);
  zoom.setAttribute("aria-label", "Zoom");
  zoomLabel.append(zoom);
  controls.append(sortSel, zoomLabel);

  const scroll = el("div", "tl-scroll");
  const foot = el("p", "tl-foot");
  root.append(controls, scroll, foot);

  function draw() {
    const keepLeft = scroll.scrollLeft;
    const t = buildTimeline(tree.people, today, { sort });
    const width = Math.round((t.maxYear - t.minYear) * scale) + PAD_RIGHT + LEFT_PAD;
    const step = scale >= 14 ? 5 : scale >= 6 ? 10 : 20;
    const xOf = (y) => Math.round((y - t.minYear) * scale) + LEFT_PAD;

    const grid = el("div", "tl-grid");
    grid.style.width = NAME_W + width + "px";

    const axis = el("div", "tl-row tl-axis");
    axis.append(el("div", "tl-name tl-corner"));
    const axisTrack = el("div", "tl-track");
    axisTrack.style.width = width + "px";
    for (let y = t.minYear; y <= t.maxYear; y += step) {
      const tick = el("span", "tl-tick", String(y));
      tick.style.left = xOf(y) + "px";
      axisTrack.append(tick);
    }
    axis.append(axisTrack);
    grid.append(axis);

    for (const r of t.rows) {
      const row = el("div", "tl-row");
      const name = el("button", "tl-name", r.nombre);
      name.type = "button";
      name.title = r.nombre;
      name.addEventListener("click", () => onPick(r.id));
      const track = el("div", "tl-track");
      track.style.width = width + "px";
      track.style.backgroundSize = step * scale + "px 100%";
      track.style.backgroundPosition = LEFT_PAD + "px 0";

      let labelLeft;
      if (r.kind === "span" || r.kind === "living") {
        const bar = el("button", `tl-bar sex-${r.sexo} ${r.kind}`);
        bar.type = "button";
        bar.style.left = xOf(r.start) + "px";
        bar.style.width = Math.max(4, Math.round((r.end - r.start) * scale)) + "px";
        bar.title = `${r.nombre}  ${r.label}`;
        bar.setAttribute("aria-label", `${r.nombre}, ${r.label}`);
        bar.addEventListener("click", () => onPick(r.id));
        track.append(bar);
        labelLeft = xOf(r.end) + 6;
      } else {
        const dot = el("button", `tl-dot sex-${r.sexo} ${r.kind}`);
        dot.type = "button";
        dot.style.left = xOf(r.start) - 5 + "px";
        dot.title = `${r.nombre}  ${r.label}`;
        dot.setAttribute("aria-label", `${r.nombre}, ${r.label}`);
        dot.addEventListener("click", () => onPick(r.id));
        track.append(dot);
        labelLeft = xOf(r.start) + 10;
      }
      const lab = el("span", "tl-label", r.label);
      lab.style.left = labelLeft + "px";
      track.append(lab);
      row.append(name, track);
      grid.append(row);
    }

    const todayLine = el("div", "tl-today");
    todayLine.style.left = NAME_W + xOf(t.today) + "px";
    todayLine.title = "Hoy";
    grid.append(todayLine);

    scroll.replaceChildren(grid);
    scroll.scrollLeft = keepLeft;
    foot.textContent = t.undated.length
      ? `Sin fechas de nacimiento ni fallecimiento (${t.undated.length}): ${t.undated.map((p) => p.nombre).join(", ")}`
      : "";
    if (!t.rows.length) foot.textContent = "Aún no hay fechas para mostrar. " + foot.textContent;
  }

  sortSel.addEventListener("change", () => { sort = sortSel.value; draw(); });
  zoom.addEventListener("input", () => { scale = Number(zoom.value); draw(); });
  draw();

  // La primera vez que la vista es visible, ajusta el zoom para que todo el rango quepa en pantalla.
  let fitted = false;
  function fit() {
    if (fitted || !scroll.clientWidth) return;
    fitted = true;
    const t = buildTimeline(tree.people, today, { sort });
    const span = t.maxYear - t.minYear;
    scale = Math.max(2, Math.min(30, Math.floor((scroll.clientWidth - NAME_W - PAD_RIGHT - LEFT_PAD) / span)));
    zoom.value = String(scale);
    draw();
  }
  return { redraw: draw, fit };
}

// ---------------------------------------------------------------- calendario

export function renderCalendar(root, tree, today, onPick) {
  const t0 = { y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) };
  let year = t0.y;
  let month = t0.m;
  let selected = today;
  root.replaceChildren();

  const head = el("div", "cal-head");
  const prev = el("button", "cal-nav", "‹");
  prev.type = "button";
  prev.setAttribute("aria-label", "Mes anterior");
  const title = el("h2", "cal-title");
  const next = el("button", "cal-nav", "›");
  next.type = "button";
  next.setAttribute("aria-label", "Mes siguiente");
  const todayBtn = el("button", "cal-today", "Hoy");
  todayBtn.type = "button";
  head.append(prev, title, next, todayBtn);

  const gridBox = el("div", "cal-grid");
  const dayPanel = el("div", "cal-day");
  dayPanel.setAttribute("aria-live", "polite");
  const upBox = el("div", "cal-upcoming");
  const note = el("p", "tl-foot");
  root.append(head, gridBox, dayPanel, upBox, note);

  const firstWord = (n) => n.split(" ")[0];

  function drawGrid() {
    title.textContent = `${MESES[month - 1]} ${year}`;
    const byDay = birthdaysFor(tree.people, year);
    gridBox.replaceChildren();
    for (const d of DIAS) gridBox.append(el("div", "cal-dow", d));
    for (const week of monthGrid(year, month)) {
      for (const c of week) {
        const key = c.date.slice(5);
        const list = c.inMonth ? byDay.get(key) || [] : [];
        const cell = el("button", "cal-cell");
        cell.type = "button";
        if (!c.inMonth) cell.classList.add("out");
        if (c.date === today) cell.classList.add("today");
        if (c.date === selected) cell.classList.add("selected");
        if (list.length) cell.classList.add("has");
        cell.append(el("span", "cal-num", String(c.day)));
        if (list.length) {
          cell.append(el("span", "cal-count", String(list.length)));
          const names = el("span", "cal-names", list.slice(0, 2).map((e) => firstWord(e.nombre)).join(", ") + (list.length > 2 ? ` +${list.length - 2}` : ""));
          cell.append(names);
          cell.setAttribute("aria-label", `${c.day} de ${MESES[month - 1]}: ${list.map((e) => e.nombre).join(", ")}`);
        } else {
          cell.setAttribute("aria-label", `${c.day} de ${MESES[Number(c.date.slice(5, 7)) - 1]}`);
        }
        cell.addEventListener("click", () => {
          selected = c.date;
          if (!c.inMonth) { year = Number(c.date.slice(0, 4)); month = Number(c.date.slice(5, 7)); }
          draw();
        });
        gridBox.append(cell);
      }
    }
  }

  function drawDay() {
    const y = Number(selected.slice(0, 4));
    const byDay = birthdaysFor(tree.people, y);
    const list = byDay.get(selected.slice(5)) || [];
    const m = Number(selected.slice(5, 7));
    const d = Number(selected.slice(8, 10));
    dayPanel.replaceChildren(el("h3", null, `${d} de ${MESES[m - 1]} de ${y}`));
    if (!list.length) {
      dayPanel.append(el("p", "muted", "Nadie cumple años este día."));
      return;
    }
    const ul = el("ul", "cal-list");
    for (const e of list) {
      const li = el("li");
      const b = el("button", "cal-person");
      b.type = "button";
      b.append(el("strong", null, (e.vivo ? "" : "† ") + e.nombre), el("span", null, ` — ${describe(e, today)}`));
      if (e.shifted) b.append(el("em", "muted", " (nació un 29 de febrero)"));
      b.addEventListener("click", () => onPick(e.id));
      li.append(b);
      ul.append(li);
    }
    dayPanel.append(ul);
  }

  function drawUpcoming() {
    upBox.replaceChildren(el("h3", null, "Próximos cumpleaños"));
    const list = upcoming(tree.people, today, 6);
    if (!list.length) { upBox.append(el("p", "muted", "No hay cumpleaños con fecha completa.")); return; }
    const ul = el("ul", "cal-list");
    for (const e of list) {
      const li = el("li");
      const b = el("button", "cal-person");
      b.type = "button";
      b.append(el("strong", null, `${e.day} ${MESES[e.month - 1].slice(0, 3)}`),
        el("span", null, ` ${e.nombre} — ${describe(e, today)}`));
      b.addEventListener("click", () => {
        selected = e.dateISO;
        year = Number(e.dateISO.slice(0, 4));
        month = e.month;
        draw();
      });
      li.append(b);
      ul.append(li);
    }
    upBox.append(ul);
  }

  function draw() {
    drawGrid();
    drawDay();
    drawUpcoming();
    const n = undatedCount(tree.people);
    note.textContent = n ? `${n} persona${n === 1 ? "" : "s"} sin día de nacimiento completo no aparece${n === 1 ? "" : "n"} en el calendario.` : "";
  }

  const shift = (delta) => {
    month += delta;
    if (month < 1) { month = 12; year -= 1; }
    if (month > 12) { month = 1; year += 1; }
    draw();
  };
  prev.addEventListener("click", () => shift(-1));
  next.addEventListener("click", () => shift(1));
  todayBtn.addEventListener("click", () => { year = t0.y; month = t0.m; selected = today; draw(); });
  draw();
  return { redraw: draw };
}
