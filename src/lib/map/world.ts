import type { Plan } from "./plan";

/**
 * The twelve areas, drawn by hand once. The stations change with every weekly edition, the lines do
 * not: a map one comes back to has to stay where it was. Lines cross where GenRank's categories
 * share names; the top left stays open.
 */
export const WORLD: Plan = {
  size: [1600, 960],
  lines: {
    content: [[160, 60], [160, 780], [280, 900], [1440, 900]],
    people: [[80, 700], [260, 700], [460, 500], [1420, 500]],
    organizations: [[80, 420], [280, 420], [420, 280], [460, 280], [980, 800], [1440, 800]],
    services: [[240, 640], [1540, 640]],
    software: [[760, 60], [760, 180], [1120, 540], [1120, 940]],
    products: [[940, 60], [940, 940]],
    activities: [[1540, 140], [620, 140], [540, 220], [540, 740]],
    concepts: [[440, 180], [820, 560]],
    events: [[1360, 60], [1360, 940]],
    places: [[1060, 60], [1180, 60], [1480, 360], [1480, 740]],
    animals: [[620, 560], [820, 760]],
    "digital-assets": [[360, 780], [500, 780]],
  },
};
