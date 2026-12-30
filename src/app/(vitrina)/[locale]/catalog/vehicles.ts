/**
 * Mașinile din scena „Ți-a ruginit mașina?”: fotografia din profil (partea stângă),
 * ruginită, și locul fiecărei piese reale pe ea. Unitatea: lățimea pozei = 1000.
 *
 * Straturile stau în public/vitrina/masini/:
 *   <id>.webp               mașina ruginită
 *   <id>-janta-<n>.webp     janta decupată, ca să se poată învârti
 *   <id>-<slug>-curat.webp  zona din jurul piesei, fără rugină (`clean`)
 *   <id>-<slug>-nou.webp    piesa din catalog așezată pe caroserie (`box`)
 *   <id>-<slug>-vechi.webp  tabla ruginită care cade (tot în `box`)
 */
export type Box = [x: number, y: number, width: number, height: number];

export type VehiclePart = {
  /** Codul din catalog; dacă dispare din baza de date, piesa nu mai apare. */
  code: string;
  slug: string;
  box: Box;
  clean: Box;
  /** Conturul piesei („x,y x,y …”): zona care se poate apăsa. */
  outline: string;
};

export type Vehicle = {
  id: string;
  name: string;
  /** Pagina modelului din catalog, unde apare aceeași mașină. */
  path: string;
  /** Lungimea față de Sprinter, ca mașinile să rămână la scară. */
  scale: number;
  height: number;
  rims: { x: number; y: number; r: number }[];
  parts: VehiclePart[];
};

/** Cât se învârte roata pe o lungime de mașină: cauciucul e de vreo 1,6 ori mai mare decât janta. */
export const turnOf = ({ rims }: Pick<Vehicle, "rims">) => `${Math.round((360 * 1000) / (2 * Math.PI * rims[0].r * 1.6))}deg`;

export const VEHICLES: Vehicle[] = [
  {
    id: "sprinter",
    name: "Sprinter",
    path: "/mercedes-benz/sprinter",
    scale: 1,
    height: 450.5,
    rims: [
      { x: 156.9, y: 384.4, r: 36.9 },
      { x: 799.4, y: 389.5, r: 36.72 },
    ],
    parts: [
      {
        code: "P14902 1",
        slug: "p14902-1",
        box: [240.0, 372.0, 152.0, 19.0],
        clean: [233.0, 350.5, 176.0, 54.0],
        outline: "240,363 240,384 247,399.5 386.5,399.5 391.5,393.5 391,364 363.5,364 358,369 266.5,368.5 257,363.5",
      },
      {
        code: "P14903 1",
        slug: "p14903-1",
        box: [178.0, 290.0, 91.0, 99.0],
        clean: [0.5, 280.5, 275.5, 155.5],
        outline: "179,290 178.5,306.5 182.5,311.5 208.5,322.5 225,342 233.5,362 237.5,388.5 265,387.5 268.5,383 267,372 256,366 248,342.5 232.5,316.5 200,291",
      },
      {
        code: "P14921 1W",
        slug: "p14921-1w",
        box: [176.0, 260.0, 192.0, 118.0],
        clean: [6.0, 181.5, 381.5, 204.0],
        outline: "176,260 176,284 204.5,295 226,319 245.5,377 354.5,376.5 367.5,260",
      },
      {
        code: "P14911 1W",
        slug: "p14911-1w",
        box: [390.5, 247.0, 217.0, 135.0],
        clean: [346.0, 181.5, 311.5, 209.5],
        outline: "392.5,247.5 392,371.5 397,378.5 559.5,381.5 600.5,378.5 604,375 607,353 604.5,247.5",
      },
      {
        code: "P14932 1",
        slug: "p14932-1",
        box: [608.5, 305.0, 143.0, 75.5],
        clean: [596.5, 252.5, 162.0, 140.5],
        outline: "608.5,380 709.5,379 730,324.5 738,316 750.5,310.5 751,305.5 608.5,305",
      },
      {
        code: "P14942 1",
        slug: "p14942-1",
        box: [842.0, 305.0, 113.0, 75.5],
        clean: [796.0, 181.5, 204.0, 231.5],
        outline: "842,306 842.5,310 858,319 866.5,329.5 886.5,380 954.5,380 954.5,305",
      },
      {
        code: "P14913 0",
        slug: "p14913-0",
        box: [705.0, 272.0, 190.0, 111.0],
        clean: [697.5, 251.5, 205.0, 190.0],
        outline: "705,376 710,380.5 730,381.5 734,349.5 745.5,321 756,309 774.5,299.5 816,296.5 842,301.5 861,318 867,332.5 871,373.5 889,374 894.5,370 891,321 876.5,295 851.5,278 823,272 765.5,275 745.5,284 726,303 711,336",
      },
    ],
  },
  {
    id: "t4",
    name: "Transporter T4",
    path: "/volkswagen/t-4",
    scale: 0.9,
    height: 405.0,
    rims: [
      { x: 177.0, y: 336.4, r: 44.7 },
      { x: 818.0, y: 335.8, r: 44.46 },
    ],
    parts: [
      {
        code: "P41702 1",
        slug: "p41702-1",
        box: [262.0, 315.0, 160.0, 25.0],
        clean: [150.0, 307.5, 279.5, 46.0],
        outline: "421.5,306 410.5,306 408,316.5 402.5,308 352,312.5 287.5,312.5 265.5,308.5 262,342 266,348.5 414.5,348.5 421.5,332.5",
      },
      {
        code: "P41703 1",
        slug: "p41703-1",
        box: [210.0, 232.0, 88.0, 107.0],
        clean: [18.5, 225.0, 287.0, 171.5],
        outline: "211,233 210,250.5 240,264.5 255,284.5 261,307 262.5,338 295,338.5 297,318.5 285.5,316.5 279.5,310.5 275,283.5 263.5,260 235,234",
      },
      {
        code: "P41721 1W",
        slug: "p41721-1w",
        box: [198.0, 211.0, 225.0, 113.5],
        clean: [0.0, 172.5, 431.0, 159.5],
        outline: "198,211.5 200.5,229.5 230.5,239.5 255,262 267,287 275.5,324 416,321.5 419,222 422.5,211",
      },
      {
        code: "P41711 1W",
        slug: "p41711-1w",
        box: [416.0, 136.0, 304.0, 204.0],
        clean: [407.0, 128.5, 324.0, 223.5],
        outline: "438.5,139.5 435,187 420,219 417.5,234.5 416,332 420.5,339.5 717,338.5 719.5,228 713,136 508,139.5 449,136",
      },
      {
        code: "P41723 1D",
        slug: "p41723-1d",
        box: [720.0, 202.0, 228.0, 135.0],
        clean: [712.0, 162.5, 288.0, 233.5],
        outline: "942.5,204.5 720,204 720,335.5 734,335.5 738.5,331 741,304 748.5,278 761,262 781.5,251 814.5,247 841,249.5 855,255 875.5,273.5 876.5,258 946.5,258",
      },
    ],
  },
  {
    id: "golf",
    name: "Golf 3",
    path: "/volkswagen/golf-iii",
    scale: 0.8,
    height: 370.0,
    rims: [
      { x: 192.6, y: 295.4, r: 51.03 },
      { x: 835.2, y: 295.6, r: 50.62 },
    ],
    parts: [
      {
        code: "P45123 1",
        slug: "p45123-1",
        box: [284.0, 283.0, 462.0, 37.0],
        clean: [276.5, 148.0, 572.5, 174.5],
        outline: "284,286.5 284.5,319.5 295,328.5 733,328.5 741.5,320.5 745.5,306.5 745.5,282.5 715.5,284 706,274 575.5,274 573.5,280.5 522,281 515,274 298,277 294,284",
      },
      {
        code: "P45113 1",
        slug: "p45113-1",
        box: [713.0, 171.0, 203.5, 150.0],
        clean: [672.0, 148.0, 328.0, 215.0],
        outline: "914.5,206.5 872,171 813,171 802,183 760.5,207 740,230.5 731.5,249 725,278 713,285.5 715.5,312 720,317.5 745.5,320 744,285 748,259.5 762,236 785.5,215.5 823,203.5 853,206 883.5,218 884.5,207",
      },
      {
        code: "P45107 1",
        slug: "p45107-1",
        box: [274.0, 234.0, 33.0, 85.5],
        clean: [1.5, 148.0, 358.0, 216.5],
        outline: "276,234 283.5,264.5 282.5,310 287,315.5 296.5,315 299.5,319 300,313 304.5,310.5 306,292.5 300.5,237",
      },
    ],
  },
];
