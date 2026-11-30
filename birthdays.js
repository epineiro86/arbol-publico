// Lógica pura del calendario de cumpleaños (sin DOM). Todas las fechas son cadenas "AAAA-MM-DD".
export const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto",
  "septiembre", "octubre", "noviembre", "diciembre"];
export const DIAS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];

const FULL_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const pad = (n) => String(n).padStart(2, "0");
const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;

function parseFull(s) {
  const m = FULL_RE.exec(s || "");
  return m ? { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) } : null;
}

// Personas sin día de nacimiento completo (no pueden salir en el calendario).
export function undatedCount(people) {
  return people.filter((p) => !parseFull(p.nacimiento)).length;
}

function entryFor(p, year) {
  const b = parseFull(p.nacimiento);
  if (!b) return null;
  const age = year - b.y;
  if (age <= 0) return null;
  let { m, d } = b;
  const shifted = m === 2 && d === 29 && !isLeap(year);
  if (shifted) d = 28;
  return { id: p.id, nombre: p.nombre, sexo: p.sexo, vivo: p.vivo !== false, age, month: m, day: d,
    dateISO: iso(year, m, d), shifted };
}

// Map "MM-DD" -> entradas de ese día en `year`.
export function birthdaysFor(people, year) {
  const map = new Map();
  for (const p of people) {
    const e = entryFor(p, year);
    if (!e) continue;
    const key = `${pad(e.month)}-${pad(e.day)}`;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(e);
  }
  for (const list of map.values()) list.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  return map;
}

// Semanas (lunes a domingo) que cubren el mes; month es 1-12.
export function monthGrid(year, month) {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const offset = (first.getUTCDay() + 6) % 7; // lunes = 0
  const daysIn = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const total = Math.ceil((offset + daysIn) / 7) * 7;
  const cells = [];
  for (let i = 0; i < total; i++) {
    const dt = new Date(Date.UTC(year, month - 1, 1 - offset + i));
    cells.push({
      date: iso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()),
      day: dt.getUTCDate(),
      inMonth: dt.getUTCMonth() === month - 1,
    });
  }
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export function describe(entry, todayISO) {
  const años = `${entry.age} año${entry.age === 1 ? "" : "s"}`;
  if (!entry.vivo) return `habría cumplido ${años}`;
  if (entry.dateISO === todayISO) return `cumple hoy ${años}`;
  return entry.dateISO > todayISO ? `cumple ${años}` : `cumplió ${años}`;
}

// Próximos cumpleaños de personas vivas desde hoy (incluido), cruzando fin de año.
export function upcoming(people, todayISO, n = 5) {
  const year = Number(todayISO.slice(0, 4));
  const all = [];
  for (const y of [year, year + 1]) {
    for (const list of birthdaysFor(people, y).values()) {
      for (const e of list) if (e.vivo && e.dateISO >= todayISO) all.push(e);
    }
  }
  all.sort((a, b) => a.dateISO.localeCompare(b.dateISO) || a.nombre.localeCompare(b.nombre, "es"));
  return all.slice(0, n);
}
