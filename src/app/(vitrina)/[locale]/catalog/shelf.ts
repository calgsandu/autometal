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
};

export const SHELF_GROUPS: ShelfGroup[] = [
  {
    id: "panou",
    type: "Panou",
    at: [150, 352],
    outline: "21,386 309,384 322,480 285,483 202,423 112,435 75,491 11,491",
  },
  {
    id: "sprinter",
    model: { name: "Sprinter", path: "/mercedes-benz/sprinter" },
    at: [490, 306],
    outline: "244,0 372,0 402,116 562,116 600,300 604,456 436,456 392,350",
  },
  {
    id: "transit",
    // Pe tabla din față scrie „TRANSIT 86-00”.
    model: { name: "Transit MK3-MK5", path: "/ford/transit-mk3-mk5" },
    at: [738, 400],
    outline: "572,134 640,120 660,54 784,54 784,138 918,146 918,180 890,456 838,512 690,516 604,482",
  },
  {
    id: "vito",
    model: { name: "Vito", path: "/mercedes-benz/vito-w638" },
    at: [972, 330],
    outline: "954,40 1016,0 1058,0 1090,48 1060,150 1046,214 1030,456 890,448 928,150",
  },
  {
    id: "delfin",
    model: { name: "Sprinter Delfin", path: "/mercedes-benz/sprinter-906-delfin" },
    at: [1160, 436],
    outline: "1102,0 1330,12 1262,190 1310,212 1262,340 1290,392 1226,520 1040,472 1072,212",
  },
  {
    id: "arca",
    type: "Arcă",
    at: [690, 588],
    outline: "268,582 440,520 480,446 700,470 830,500 880,436 1050,462 1080,636 700,660 290,660",
  },
  {
    id: "prag",
    type: "Prag",
    at: [1366, 300],
    outline: "1244,534 1304,285 1315,94 1338,75 1413,109 1437,536 1409,538 1386,360 1334,498 1289,517",
  },
  {
    id: "scara",
    type: "Scară",
    at: [1482, 540],
    outline: "1443,585 1454,450 1495,371 1529,390 1525,487 1503,588",
  },
];
