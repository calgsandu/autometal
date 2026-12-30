import assert from "node:assert/strict";
import { isOtherSide, partSize, partTitle } from "@/lib/vitrina/part-title";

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

const left = { externalCode: "P14623 1", description: "Prag / lung / întreg / L" };
assert.equal(isOtherSide(left, { externalCode: "P14623 2", description: "Prag / lung / întreg / R" }), true);
assert.equal(isOtherSide(left, { externalCode: "P14623 2M", description: "Prag / lung / întreg / R" }), false);
assert.equal(isOtherSide(left, { externalCode: "P14623 2", description: "Prag ușă față R" }), false);
assert.equal(isOtherSide(left, { externalCode: null, description: "Prag / lung / întreg / R" }), false);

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

console.log("part title tests passed");
