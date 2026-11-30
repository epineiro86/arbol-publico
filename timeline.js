// Lógica pura de la cronología (sin DOM): filas con inicio/fin en años decimales.
const DATE_RE = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/;

// "1950" -> mitad del año; "1950-03" -> mitad del mes; "1950-03-02" -> el día exacto.
export function decimalYear(s) {
  const m = DATE_RE.exec(s || "");
  if (!m) return null;
  const y = Number(m[1]);
  if (m[3]) {
    const start = Date.UTC(y, 0, 1);
    return y + (Date.UTC(y, Number(m[2]) - 1, Number(m[3])) - start) / (Date.UTC(y + 1, 0, 1) - start);
  }
  if (m[2]) return y + (Number(m[2]) - 0.5) / 12;
  return y + 0.5;
}

const year4 = (s) => String(s).slice(0, 4);

function lifeLabel(kind, p) {
  switch (kind) {
    case "living": return `${year4(p.nacimiento)} –`;
    case "span": return `${year4(p.nacimiento)} – ${year4(p.fallecimiento)}`;
    case "unknown-death": return `${year4(p.nacimiento)} – ?`;
    default: return `† ${year4(p.fallecimiento)}`;
  }
}

export function buildTimeline(people, todayISO, { sort = "nacimiento" } = {}) {
  const today = decimalYear(todayISO);
  const rows = [];
  const undated = [];
  for (const p of people) {
    const s = decimalYear(p.nacimiento);
    const e = decimalYear(p.fallecimiento);
    let kind, start, end;
    if (s != null && e != null) { kind = "span"; start = s; end = Math.max(s, e); }
    else if (s != null && p.vivo !== false) { kind = "living"; start = s; end = Math.max(s, today); }
    else if (s != null) { kind = "unknown-death"; start = end = s; }
    else if (e != null) { kind = "death-only"; start = end = e; }
    else { undated.push(p); continue; }
    rows.push({ id: p.id, nombre: p.nombre, sexo: p.sexo, kind, start, end, label: lifeLabel(kind, p) });
  }
  if (sort === "nombre") rows.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  else rows.sort((a, b) => a.start - b.start || a.nombre.localeCompare(b.nombre, "es"));

  const lo = rows.length ? Math.min(...rows.map((r) => r.start)) : today - 50;
  const hi = rows.length ? Math.max(today, ...rows.map((r) => r.end)) : today;
  const minYear = Math.floor(lo / 10) * 10;
  let maxYear = Math.ceil(hi / 10) * 10;
  if (maxYear <= minYear) maxYear = minYear + 10;
  return { rows, undated, minYear, maxYear, today };
}
