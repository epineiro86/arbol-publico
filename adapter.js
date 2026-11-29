// Convierte el JSON de build_tree al formato de family-chart.
export function toChartData(tree) {
  return tree.people.map((p) => ({
    id: p.id,
    data: { ...p, gender: p.sexo === "F" ? "F" : "M", avatar: p.foto || null },
    rels: {
      parents: [p.padre, p.madre].filter(Boolean),
      spouses: [...(p.parejas || [])],
      children: [...(p.hijos || [])],
    },
  }));
}
