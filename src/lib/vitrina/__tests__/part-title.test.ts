import assert from "node:assert/strict";
import { joinSides, listEntries, partSize, partTitle, splitSide } from "@/lib/vitrina/part-title";

assert.equal(partTitle("Prag / lung / întreg / L"), "Prag, lung, întreg, stânga");
assert.equal(partTitle("Prag 4/5uși R"), "Prag 4/5 uși dreapta");
assert.equal(partTitle("Порог 4/5 дверей R", "ru"), "Порог 4/5 дверей правая сторона");
assert.equal(partTitle("Prag / element reparație / L==R"), "Prag, element reparație, stânga sau dreapta");
assert.equal(partTitle("Carenaje față 1set==2buc L++R"), "Carenaje față set 2 buc stânga + dreapta");
assert.equal(partTitle("Carenaje 1set==4buc față++spate L++R"), "Carenaje set 4 buc față + spate stânga + dreapta");
assert.equal(partTitle("ARIPĂ SPATE+++LATERALĂ 1L"), "ARIPĂ SPATE + LATERALĂ 1L");
assert.equal(partTitle("Arca aripă spate 4/5uși SDN==HB L"), "Arca aripă spate 4/5 uși SDN/HB stânga");
assert.equal(partTitle("Panou lateral 1L /înălțime 73cm/73X143cm /"), "Panou lateral 1L, înălțime 73\u00a0cm/73×143\u00a0cm");
assert.equal(partTitle("Крыло / высота  90  см/ L", "ru"), "Крыло, высота 90\u00a0см, левая сторона");
assert.equal(partTitle("Scară++++prag interior ușă față L"), "Scară + prag interior ușă față stânga");
// Notele interne nu ajung la client.
assert.equal(partTitle("Carenaj spate L / nu mai comandăm /"), "Carenaj spate stânga");
assert.equal(partTitle("Prag 4/5uși L / 2buc 15 euro /"), "Prag 4/5 uși stânga");
assert.equal(partTitle("Carenaj față HB R /5buc--175 /"), "Carenaj față HB dreapta");
assert.equal(partTitle("Semnalizator față galben R /133/"), "Semnalizator față galben dreapta");
assert.equal(partTitle("Подкрылок задний L / больше не заказываем /", "ru"), "Подкрылок задний левая сторона");

for (const [title, side, name, locale] of [
  ["Prag, lung, întreg, stânga", "L", "Prag, lung, întreg", "ro"],
  ["Carenaj față HB dreapta", "R", "Carenaj față HB", "ro"],
  ["Aripă stânga, bază lungă", "L", "Aripă, bază lungă", "ro"],
  ["Порог 4/5 дверей правая сторона", "R", "Порог 4/5 дверей", "ru"],
  // La panourile numerotate, litera părții e lipită de număr.
  ["Panou lateral 1L, înălțime 73\u00a0cm", "L", "Panou lateral 1, înălțime 73\u00a0cm", "ro"],
  // Bune pe oricare parte sau seturi pentru amândouă.
  ["Prag, element reparație, stânga sau dreapta", "LR", "Prag, element reparație", "ro"],
  ["Порог, левая или правая сторона", "LR", "Порог", "ru"],
  ["Carenaje față set 2 buc stânga + dreapta", "LR", "Carenaje față set 2 buc", "ro"],
  ["Подкрылки, обе стороны", "LR", "Подкрылки", "ru"],
] as const) {
  const split = splitSide(title, locale);
  assert.deepEqual([split?.side, split?.name], [side, name]);
}
assert.equal(splitSide("Panou spate"), null);
assert.equal(splitSide("Scut motor 2.5 LDV"), null);

const part = (id: string, code: string | null, description: string, years = "") => ({ id, code, description, years });
const joined = (parts: ReturnType<typeof part>[]) =>
  joinSides(parts, "ro", ({ years }) => years).map(({ name, cells }) => [name, ...cells.map(({ side, part }) => `${side ?? "-"} ${part.id}`)].join(" | "));
// Stânga stă mereu prima, pe locul celei care apare întâi în listă; restul își păstrează ordinea.
assert.deepEqual(
  joined([
    part("a", "P45323 4", "Prag 3 uși dreapta"),
    part("b", "X1", "Panou spate"),
    part("c", "P45323 3", "Prag 3 uși stânga"),
  ]),
  ["Prag 3 uși | L c | R a", "Panou spate | - b"],
);
// Două perechi cu aceeași denumire: se aleg după codurile vecine, apoi după ordine.
assert.deepEqual(
  joined([
    part("a", "T100-1", "Aripă stânga"),
    part("b", "BZ7001", "Aripă stânga"),
    part("c", "BZ7002", "Aripă dreapta"),
    part("d", null, "Aripă dreapta"),
  ]),
  ["Aripă | L a | R d", "Aripă | L b | R c"],
);
// Alți ani înseamnă altă piesă.
assert.deepEqual(joined([part("a", "1", "Aripă stânga", "1995"), part("b", "2", "Aripă dreapta", "2006")]), ["Aripă | L a", "Aripă | R b"]);

assert.deepEqual(partSize("Aripă spate / bază lungă / înălțime  90  cm/ L"), { height: "90 cm", length: null });
assert.deepEqual(partSize("Panou lateral 1L /înălțime 35cm/35X118,7 /"), { height: "35 cm", length: "118,7 cm" });
assert.deepEqual(partSize("Panou lateral 1L /pînă sub geam /98X143cm/"), { height: "98 cm", length: "143 cm" });
assert.deepEqual(partSize("Prag 2uși / bază scurtă 1920mm / L"), { height: null, length: "1920 mm" });
assert.deepEqual(partSize("Panou /înălțime 73cm/73X143cm /", "ru"), { height: "73 см", length: "143 см" });
// Grosimea și mărimile fără înțeles clar nu sunt cote.
assert.equal(partSize("Prag ușă glisantă / grosimea 1mm / R"), null);
assert.equal(partSize("Panou reparație gură alimentare combustibil 20 x 25cm"), null);
assert.equal(partSize("Etanșant ușă portbagaj / 5X400 /"), null);
assert.equal(partSize("Panou lateral 2R 4 X 4 / bază medie /"), null);

// Pe liste, anii apar doar unde două piese ar arăta la fel.
const row = (id: string, code: string | null, description: string, meta: string | null, years: string | null, isLocal = false) => ({
  id, code, description, meta, years, isLocal,
});
const listed = (...parts: ReturnType<typeof row>[]) =>
  listEntries(parts, "ro", ({ meta, years }) => `${meta} ${years}`).map(
    ({ name, meta, exact, cells }) => `${name} | ${meta} | ${exact ? "seamănă" : "fără"} | ${cells.map(({ side, part }) => `${side ?? "-"}${part.id}`).join(" ")}`,
  );
assert.deepEqual(
  listed(row("a", "1", "Prag stânga", "Vito", "1995"), row("b", "2", "Prag dreapta", "Vito", "1995"), row("c", "3", "Arcă stânga sau dreapta", "Vito", "1995")),
  ["Prag | Vito | fără | La Rb", "Arcă | Vito | fără | -c"],
);
// Aceeași mașină, alți ani: se scriu anii. Aceiași ani, alt cod: rămân două, fără cod scris.
assert.deepEqual(listed(row("a", "1", "Aripă", "Transit", "2000-2006"), row("b", "2", "Aripă", "Transit", "2006-2014")), [
  "Aripă | Transit, 2000-2006 | fără | -a",
  "Aripă | Transit, 2006-2014 | fără | -b",
]);
assert.deepEqual(listed(row("a", "1", "Aripă", null, null), row("b", "2", "Aripă", null, null)), ["Aripă | null | fără | -a", "Aripă | null | fără | -b"]);
// Trecută de două ori, fără cod: o singură dată. Una locală și una cumpărată rămân două.
assert.deepEqual(listed(row("a", null, "Arcă", null, null, true), row("b", null, "Arcă", null, null, true)), ["Arcă | null | fără | -a"]);
assert.deepEqual(listed(row("a", null, "Arcă", null, null, true), row("b", "7", "Arcă", null, null)), ["Arcă | null | seamănă | -a", "Arcă | null | seamănă | -b"]);
// Din patru carduri arătate se compară doar ele între ele, nu cu unul ascuns.
assert.equal(listEntries([row("a", null, "Arcă", null, null, true), row("b", "2", "Arcă", null, null)], "ro", () => null, 1)[0].exact, false);

console.log("part title tests passed");
