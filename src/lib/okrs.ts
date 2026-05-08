export interface KR {
  id: string;
  label: string;
}

export interface OKR {
  id: string;
  label: string;
  color: string; // hsl tailwind color
  krs: KR[];
}

export const OKRS: OKR[] = [
  {
    id: "growth",
    label: "Growth Engine",
    color: "#6C63FF",
    krs: [
      { id: "growth-kr1", label: "Cobertura tandem" },
      { id: "growth-kr2", label: "Competitividad" },
    ],
  },
  {
    id: "fintech",
    label: "Energy Fintech Machine",
    color: "#2DD4BF",
    krs: [
      { id: "fintech-kr1", label: "Optimizador de operaciones de compra/venta" },
      { id: "fintech-kr2", label: "Margen +2% sobre mercado" },
      { id: "fintech-kr3", label: "Mejora condiciones financieras" },
      { id: "fintech-kr4", label: "Gestión de riesgo" },
    ],
  },
  {
    id: "generacion",
    label: "Generación",
    color: "#F59E0B",
    krs: [
      { id: "generacion-kr1", label: "Proyectos Gx" },
      { id: "generacion-kr2", label: "Renting" },
      { id: "generacion-kr3", label: "Comunidades" },
    ],
  },
  {
    id: "ai",
    label: "AI Native",
    color: "#EC4899",
    krs: [
      { id: "ai-kr1", label: "Adopción 100% herramientas" },
      { id: "ai-kr2", label: "Automatizaciones 80% tareas manuales" },
      { id: "ai-kr3", label: "Un proyecto por persona en nube BIA" },
    ],
  },
];

export function findOkr(id: string | null | undefined): OKR | undefined {
  if (!id) return undefined;
  return OKRS.find((o) => o.id === id);
}

export function findKr(okrId: string | null | undefined, krId: string | null | undefined): KR | undefined {
  const okr = findOkr(okrId);
  if (!okr || !krId) return undefined;
  return okr.krs.find((k) => k.id === krId);
}

export function okrCatalogForPrompt(): string {
  return OKRS.map((o) => {
    const krs = o.krs.map((k) => `    - ${k.id}: ${k.label}`).join("\n");
    return `- ${o.id}: ${o.label}\n${krs}`;
  }).join("\n");
}
