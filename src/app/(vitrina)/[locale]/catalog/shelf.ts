/**
 * Peretele cu piese din public/vitrina/raft.webp, împărțit pe grupuri.
 * Coordonatele sunt în unitățile pozei micșorate la 1540 × 660.
 */
export const SHELF = { src: "/vitrina/raft.webp", width: 1540, height: 660 };

export type ShelfGroup = {
  id: string;
  /** Un model (cu pagina lui) sau o categorie din baza de date. */
  model?: { name: string; path: string };
  type?: string;
  /** Unde stă eticheta pe poză. */
  at: [x: number, y: number];
  outline: string;
  codes: string[];
};

export const SHELF_GROUPS: ShelfGroup[] = [
  {
    id: "panou",
    type: "Panou",
    at: [150, 352],
    outline: "21,386 309,384 322,480 285,483 202,423 112,435 75,491 11,491",
    codes: ["T3542011D", "P22211 1W", "P41711 1W", "P13811 1W", "P14932 1", "P14911 1SR"],
  },
  {
    id: "sprinter",
    model: { name: "Sprinter", path: "/mercedes-benz/sprinter" },
    at: [490, 330],
    outline: "244,0 372,0 402,116 562,116 600,300 604,456 436,456 392,350",
    codes: ["P14921 1M", "P14903 1", "P14911 1W", "P14904 1", "P14905 1", "P14942 1"],
  },
  {
    id: "transit",
    // Pe tabla din față scrie „TRANSIT 86-00”.
    model: { name: "Transit MK3-MK5", path: "/ford/transit-mk3-mk5" },
    at: [738, 400],
    outline: "572,134 640,120 660,54 784,54 784,138 918,146 918,180 890,456 838,512 690,516 604,482",
    codes: ["P22221 1M", "P22213 1D", "P22211 1W", "P22802 1", "P22822 1M", "P22241 1"],
  },
  {
    id: "vito",
    model: { name: "Vito", path: "/mercedes-benz/vito-w638" },
    at: [972, 330],
    outline: "954,40 1016,0 1058,0 1090,48 1060,150 1046,214 1030,456 890,448 928,150",
    codes: ["P14621 1M", "P14613 1", "P14611 1W", "P14623 1M", "P14671 1", "P14623 1"],
  },
  {
    id: "delfin",
    model: { name: "Sprinter Delfin", path: "/mercedes-benz/sprinter-906-delfin" },
    at: [1160, 392],
    outline: "1102,0 1330,12 1262,190 1310,212 1262,340 1290,392 1226,520 1040,472 1072,212",
    codes: ["T3548011", "T3548160", "T3548013N", "T3548320", "T3548150", "T3548230"],
  },
  {
    id: "arca",
    type: "Arcă",
    at: [690, 588],
    outline: "268,582 440,520 480,446 700,470 830,500 880,436 1050,462 1080,636 700,660 290,660",
    codes: ["P45113 1", "P22613 3", "P41713 1K", "P94013 3", "P32513 1", "P93213 1"],
  },
  {
    id: "prag",
    type: "Prag",
    at: [1366, 300],
    outline: "1244,534 1304,285 1315,94 1338,75 1413,109 1437,536 1409,538 1386,360 1334,498 1289,517",
    codes: ["P45123 3", "P65823 1", "P45323 3", "P14902 1", "P41702 1", "P45023 3"],
  },
  {
    id: "scara",
    type: "Scară",
    at: [1482, 540],
    outline: "1443,585 1454,450 1495,371 1529,390 1525,487 1503,588",
    codes: ["P23522 1", "P13822 1", "P41722 3", "P22822 1M", "P23522 3", "P14905 1"],
  },
];
