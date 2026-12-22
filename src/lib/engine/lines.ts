/** One colour per top-level area, like the lines of a metro. All carry white text at 4.5:1 or better. */
const COLORS: Record<string, string> = {
  content: "#b91c1c",
  people: "#a21caf",
  places: "#15803d",
  products: "#b45309",
  software: "#1d4ed8",
  services: "#0f766e",
  organizations: "#475569",
  activities: "#6d28d9",
  concepts: "#6d4c41",
  animals: "#4d7c0f",
  events: "#be185d",
  "digital-assets": "#0e7490",
};

export const lineColor = (area: string) => COLORS[area] ?? "#334155";
